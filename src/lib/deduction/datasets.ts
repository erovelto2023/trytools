import { ENTITY_SCHEMAS } from "./templates";
import type {
  AttributeDef,
  DatasetColumn,
  DatasetRow,
  EntityKind,
  EntitySchema,
  SavedDataset,
} from "./types";

export type DatasetIssue = {
  row?: number;
  column?: string;
  message: string;
};

export type DatasetValidationResult = {
  dataset: SavedDataset | null;
  issues: DatasetIssue[];
  warnings: string[];
  headers: string[];
  rowCount: number;
  validRowCount: number;
};

type CsvRow = {
  cells: string[];
  line: number;
};

type CsvTable = {
  headers: string[];
  rows: CsvRow[];
  issues: DatasetIssue[];
};

const NAME_HEADERS = new Set(["name", "candidate", "candidatename", "entry", "entryname"]);
const MAX_ROWS = 100_000;

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function makeDatasetId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `dataset-${crypto.randomUUID()}`;
  }
  return `dataset-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function previewValues(values: string[], limit = 8): string {
  const shown = values.slice(0, limit).join(", ");
  return values.length > limit ? `${shown}, …` : shown;
}

/** A small CSV reader with quoted fields, escaped quotes, CRLF and BOM support. */
export function parseCsvTable(text: string): CsvTable {
  const source = text.replace(/^\uFEFF/, "");
  const issues: DatasetIssue[] = [];
  const records: CsvRow[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;

  const commitField = () => {
    cells.push(field);
    field = "";
  };

  const commitRecord = (nextLine: number) => {
    const empty = cells.every((cell) => cell.trim() === "");
    if (!empty) records.push({ cells, line: recordLine });
    cells = [];
    recordLine = nextLine;
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (character === "\n") line += 1;
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ",") {
      commitField();
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      commitField();
      commitRecord(line + 1);
      line += 1;
    } else {
      field += character;
    }
  }

  if (inQuotes) issues.push({ message: "The CSV ends inside a quoted field. Check the quotation marks." });
  if (field.length > 0 || cells.length > 0) {
    commitField();
    commitRecord(line);
  }

  if (records.length === 0) {
    issues.push({ message: "The CSV is empty. Add a header row and at least two candidates." });
    return { headers: [], rows: [], issues };
  }

  const headerRecord = records.shift()!;
  const headers = headerRecord.cells.map((header) => header.trim());
  const seenHeaders = new Map<string, number>();
  headers.forEach((header, index) => {
    if (!header) {
      issues.push({ row: headerRecord.line, column: `Column ${index + 1}`, message: "Every CSV column needs a header." });
      return;
    }
    const key = normalize(header);
    if (seenHeaders.has(key)) {
      issues.push({
        row: headerRecord.line,
        column: header,
        message: `The header “${header}” appears more than once.`,
      });
    } else {
      seenHeaders.set(key, index);
    }
  });

  if (records.length > MAX_ROWS) {
    issues.push({ message: `This file has ${records.length.toLocaleString()} rows; the maximum is ${MAX_ROWS.toLocaleString()}.` });
  }

  return { headers, rows: records.slice(0, MAX_ROWS), issues };
}

type ColumnMapping = {
  column: DatasetColumn;
  index: number;
  known: AttributeDef | null;
};

function mapColumns(schema: EntitySchema, headers: string[], issues: DatasetIssue[]): {
  nameIndex: number;
  mappings: ColumnMapping[];
} {
  const nameIndexes = headers
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => NAME_HEADERS.has(normalize(header)));

  if (nameIndexes.length === 0) {
    issues.push({ message: "Add a “name” column for the candidate names." });
  } else if (nameIndexes.length > 1) {
    issues.push({ message: "Use exactly one candidate-name column, such as “name” or “candidate”." });
  }
  const nameIndex = nameIndexes[0]?.index ?? -1;

  const usedKnown = new Map<string, string>();
  const mappings: ColumnMapping[] = [];

  headers.forEach((header, index) => {
    if (nameIndexes.some((item) => item.index === index)) return;
    if (!header) return;
    const normalized = normalize(header);
    if (!normalized) return;

    const known =
      schema.attributes.find(
        (attribute) => normalize(attribute.key) === normalized || normalize(attribute.label) === normalized
      ) ?? null;

    if (known) {
      const previous = usedKnown.get(known.key);
      if (previous) {
        issues.push({
          column: header,
          message: `“${header}” and “${previous}” both map to the ${known.label} attribute. Keep one.`,
        });
        return;
      }
      usedKnown.set(known.key, header);
      mappings.push({
        column: { key: known.key, label: known.label, short: known.short, values: [], custom: false, sourceHeader: header },
        index,
        known,
      });
      return;
    }

    const key = `custom_${normalized || index + 1}`;
    const short = `C${mappings.filter((mapping) => mapping.column.custom).length + 1}`;
    mappings.push({
      column: { key, label: header, short, values: [], custom: true, sourceHeader: header },
      index,
      known: null,
    });
  });

  if (mappings.length === 0) {
    issues.push({ message: "Add at least one attribute column after the name column." });
  }

  return { nameIndex, mappings };
}

export function validateDatasetCsv(
  text: string,
  options: { entity: EntityKind; name?: string; sourceName?: string }
): DatasetValidationResult {
  const schema = ENTITY_SCHEMAS[options.entity];
  const table = parseCsvTable(text);
  const issues: DatasetIssue[] = [...table.issues];
  const warnings: string[] = [];

  if (!schema) {
    return {
      dataset: null,
      issues: [{ message: "Choose a valid candidate type before uploading." }],
      warnings,
      headers: table.headers,
      rowCount: table.rows.length,
      validRowCount: 0,
    };
  }

  const { nameIndex, mappings } = mapColumns(schema, table.headers, issues);
  const validNames = new Set<string>();
  const validTuples = new Set<string>();
  const knownValues = new Map<string, Set<string>>();
  const customValues = new Map<string, string[]>();

  mappings.forEach(({ column }) => {
    if (column.custom) customValues.set(column.key, []);
    else knownValues.set(column.key, new Set());
  });

  const rows: DatasetRow[] = [];

  table.rows.forEach((record) => {
    const line = record.line;
    if (record.cells.length !== table.headers.length) {
      issues.push({
        row: line,
        message: `This row has ${record.cells.length} cells but the header has ${table.headers.length}.`,
      });
      return;
    }

    const rawName = nameIndex >= 0 ? record.cells[nameIndex]?.trim() ?? "" : "";
    if (!rawName) {
      issues.push({ row: line, column: table.headers[nameIndex] || "name", message: "Candidate name is blank." });
      return;
    }

    const attributes: Record<string, string> = {};
    let rowValid = true;

    mappings.forEach(({ column, index, known }) => {
      const raw = record.cells[index]?.trim() ?? "";
      if (!raw) {
        issues.push({
          row: line,
          column: column.sourceHeader,
          message: `Value is blank; every candidate needs a ${column.label.toLowerCase()} value.`,
        });
        rowValid = false;
        return;
      }

      if (known) {
        const canonical = known.values.find((value) => value.toLowerCase() === raw.toLowerCase());
        if (!canonical) {
          issues.push({
            row: line,
            column: column.sourceHeader,
            message: `“${raw}” is not a valid ${known.label.toLowerCase()}. Use one of: ${previewValues(known.values)}.`,
          });
          rowValid = false;
          return;
        }
        attributes[column.key] = canonical;
        knownValues.get(column.key)?.add(canonical);
      } else {
        attributes[column.key] = raw;
        const values = customValues.get(column.key);
        if (values && !values.includes(raw)) values.push(raw);
      }
    });

    if (!rowValid) return;

    const nameKey = rawName.toLowerCase();
    if (validNames.has(nameKey)) {
      issues.push({
        row: line,
        column: table.headers[nameIndex] || "name",
        message: `Duplicate candidate name “${rawName}”. Candidate names must be unique.`,
      });
      return;
    }
    validNames.add(nameKey);

    const tuple = mappings.map(({ column }) => attributes[column.key]).join("\u0001");
    if (validTuples.has(tuple)) {
      issues.push({
        row: line,
        message: `Duplicate candidate attributes for “${rawName}”. Two candidates cannot share every attribute.`,
      });
      return;
    }
    validTuples.add(tuple);

    rows.push({ name: rawName, attributes });
  });

  if (rows.length < 2 && issues.length === 0) {
    issues.push({ message: "A dataset needs at least two valid candidate rows." });
  }

  const columns: DatasetColumn[] = mappings.map(({ column, known }) => {
    const values = known
      ? known.values.filter((value) => knownValues.get(column.key)?.has(value))
      : customValues.get(column.key) ?? [];
    return { ...column, values };
  });

  const usable = columns.filter((column) => column.values.length >= 2);
  if (usable.length < 2 && columns.length > 0) {
    warnings.push("Fewer than two columns have two or more values, so this dataset cannot support a useful clue chain.");
  }
  if (columns.some((column) => column.values.length < 2)) {
    const flat = columns.filter((column) => column.values.length < 2).map((column) => column.label);
    warnings.push(`${flat.join(", ")} ${flat.length === 1 ? "has" : "have"} only one value and cannot eliminate anyone.`);
  }
  const customColumns = columns.filter((column) => column.custom);
  if (customColumns.length > 0) {
    warnings.push(
      `${customColumns.length} custom column${customColumns.length === 1 ? "" : "s"} (${customColumns
        .map((column) => column.label)
        .join(", ")}) will use generic clues. Built-in attribute names give more natural clue text.`
    );
  }
  if (rows.length > 0 && rows.length < 20) {
    warnings.push("Small datasets may not leave enough candidates for every clue. Generation will tell you if the clue count is too high.");
  }

  const dataset =
    issues.length === 0 && rows.length >= 2
      ? {
          id: makeDatasetId(),
          name: options.name?.trim() || options.sourceName?.replace(/\.[^.]+$/, "") || "Untitled dataset",
          entity: options.entity,
          columns,
          rows,
          createdAt: new Date().toISOString(),
          sourceName: options.sourceName,
        }
      : null;

  return {
    dataset,
    issues,
    warnings,
    headers: table.headers,
    rowCount: table.rows.length,
    validRowCount: rows.length,
  };
}

/** Rehydrates stored dataset columns into the clue attributes used by the engine. */
export function datasetAttributeDefs(dataset: SavedDataset, schema: EntitySchema): AttributeDef[] {
  return dataset.columns.map((column) => {
    const known = column.custom ? null : schema.attributes.find((attribute) => attribute.key === column.key);
    if (known) {
      return {
        ...known,
        values: column.values.length > 0 ? column.values : known.values,
      };
    }
    return {
      key: column.key,
      label: column.label,
      short: column.short,
      values: column.values,
      phrase: (value: string) => `has ${value} for ${column.label.toLowerCase()}`,
    };
  });
}

export function datasetTemplate(entity: EntityKind): string {
  const schema = ENTITY_SCHEMAS[entity];
  const attributes = schema.attributes.slice(0, 8);
  const header = ["name", ...attributes.map((attribute) => attribute.key)].join(",");
  const rows = Array.from({ length: 4 }, (_, rowIndex) => {
    const cells = attributes.map((attribute) => {
      const value = attribute.values[Math.min(rowIndex, attribute.values.length - 1)];
      return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
    });
    return [`Candidate ${String.fromCharCode(65 + rowIndex)}`, ...cells].join(",");
  });
  return `${header}\n${rows.join("\n")}\n`;
}

export function datasetEntityLabel(entity: EntityKind): string {
  return ENTITY_SCHEMAS[entity]?.label ?? entity;
}

export function datasetSummary(dataset: SavedDataset): string {
  return `${dataset.rows.length.toLocaleString()} rows · ${dataset.columns.length} attributes · ${datasetEntityLabel(dataset.entity)}`;
}
