import { datasetAttributeDefs } from "./datasets";
import { randomFor, shuffled } from "./random";
import { categoryById, ENTITY_SCHEMAS } from "./templates";
import type {
  AttributeDef,
  Candidate,
  CategoryDefinition,
  DeductionDifficulty,
  DeductionSection,
  EntitySchema,
  QualityCheck,
  SavedDataset,
} from "./types";

/** Spreadsheet-style label for roster values: A…Z, AA, AB, … */
export function attributeCode(index: number): string {
  let value = Math.max(0, Math.floor(index));
  let code = "";
  do {
    code = String.fromCharCode(65 + (value % 26)) + code;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return code;
}

const DIFFICULTY_ORDER: Record<DeductionDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  expert: "Expert",
};

function tupleKey(values: Record<string, string>, attributes: AttributeDef[]): string {
  return attributes.map((attribute) => values[attribute.key]).join("|");
}

/** Names an authored answer and keeps every other candidate's name unique. */
function applyAnswerName(candidates: Candidate[], answer: Candidate, name?: string): void {
  const trimmed = name?.trim();
  if (!trimmed) return;
  const normalized = trimmed.toLowerCase();
  let suffix = 2;
  candidates.forEach((candidate) => {
    if (candidate === answer || candidate.name.trim().toLowerCase() !== normalized) return;
    let replacement = `${candidate.name} ${suffix}`;
    while (candidates.some((item) => item !== candidate && item.name.trim().toLowerCase() === replacement.toLowerCase())) {
      suffix += 1;
      replacement = `${candidate.name} ${suffix}`;
    }
    candidate.name = replacement;
    suffix += 1;
  });
  answer.name = trimmed;
}

function randomValue(attribute: AttributeDef, random: () => number): string {
  return attribute.values[Math.floor(random() * attribute.values.length) % attribute.values.length];
}

/**
 * Picks K independent attributes. The first K are the nicest, broadest clues;
 * if a short clue list cannot distinguish the candidate count, rarer attributes
 * replace the narrow ones until the grid has enough distinct combinations.
 */
export function chooseAttributes(schema: EntitySchema, clueCount: number, candidateCount: number): AttributeDef[] {
  if (clueCount < 1) throw new Error("A section needs at least one clue.");
  if (clueCount > schema.attributes.length) {
    throw new Error(`${schema.label} puzzles support up to ${schema.attributes.length} clues.`);
  }

  const selected = schema.attributes.slice(0, clueCount);
  const remaining = schema.attributes.slice(clueCount).sort((a, b) => b.values.length - a.values.length);
  let product = selected.reduce((total, attribute) => total * attribute.values.length, 1);

  while (product < candidateCount && remaining.length > 0) {
    let smallestIndex = 0;
    for (let index = 1; index < selected.length; index += 1) {
      if (selected[index].values.length < selected[smallestIndex].values.length) smallestIndex = index;
    }
    product /= selected[smallestIndex].values.length;
    selected[smallestIndex] = remaining.shift()!;
    product *= selected[smallestIndex].values.length;
  }

  if (product < candidateCount) {
    throw new Error(
      `Not enough discriminating attributes for ${candidateCount.toLocaleString()} candidates with ${clueCount} clues.`
    );
  }
  return selected;
}

export type SectionInput = {
  categoryId: string;
  difficulty: DeductionDifficulty;
  candidateCount: number;
  clueCount: number;
  seed: number;
  chapterNumber?: number;
  sectionNumber?: number;
  /** When supplied, candidates and clue attributes come from this dataset. */
  dataset?: SavedDataset;
  /** A display name to force onto the verified answer (used by authored cases). */
  answerName?: string;
  /** Valid attribute values to force onto the verified answer before clues are built. */
  answerValues?: Record<string, string>;
};

/**
 * Builds one independently validated section. Candidate tuples are unique on
 * the selected attributes, and a short chain of near-answer candidates makes
 * every clue necessary: after clue k there is still at least one candidate that
 * only the next clue can remove.
 */
export function generateSection(input: SectionInput): DeductionSection {
  const category = categoryById(input.categoryId);
  if (!category) throw new Error(`Unknown puzzle category: ${input.categoryId}`);

  const schema = ENTITY_SCHEMAS[category.entity];
  if (input.dataset) return generateDatasetSection(input, category, schema);

  const candidateCount = Math.max(2, Math.round(input.candidateCount));
  const clueCount = Math.max(1, Math.round(input.clueCount));
  const attributes = chooseAttributes(schema, clueCount, candidateCount);
  const random = randomFor(input.seed);
  // Offset the display-name sequence so the answer is not always the first
  // generated name. The tuple chain remains independent and deterministic.
  const nameOffset = Math.floor(randomFor(input.seed ^ 0x51ed270b)() * 50000);
  const answerValues: Record<string, string> = {};
  attributes.forEach((attribute) => {
    answerValues[attribute.key] = randomValue(attribute, random);
  });
  // Authored cases can pin the answer's attributes (for example a weapon whose
  // display name states its era and origin) while the engine still builds and
  // verifies the full clue chain around that answer.
  Object.entries(input.answerValues ?? {}).forEach(([key, value]) => {
    const attribute = attributes.find((candidate) => candidate.key === key);
    if (!attribute) return;
    const canonical = attribute.values.find((candidate) => candidate.toLowerCase() === value.toLowerCase());
    if (canonical) answerValues[key] = canonical;
  });

  const usedTuples = new Set<string>([tupleKey(answerValues, attributes)]);
  const usedNames = new Set<string>();
  const rows: Record<string, string>[] = [answerValues];

  function nameFor(index: number, values: Record<string, string>): string {
    let name = schema.displayName(index + nameOffset, values);
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${schema.displayName(index + nameOffset, values)} ${suffix}`;
      suffix += 1;
    }
    usedNames.add(name);
    return name;
  }

  function uniqueTuple(build: (values: Record<string, string>) => void): Record<string, string> | null {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const values: Record<string, string> = {};
      build(values);
      const key = tupleKey(values, attributes);
      if (!usedTuples.has(key)) {
        usedTuples.add(key);
        return values;
      }
    }
    return null;
  }

  // A chain of near misses guarantees that no clue is redundant.
  attributes.forEach((attribute, index) => {
    const values = uniqueTuple((next) => {
      attributes.forEach((field, position) => {
        if (position < index) next[field.key] = answerValues[field.key];
        else if (position === index) {
          const allowed = field.values.filter((value) => value !== answerValues[field.key]);
          next[field.key] = allowed[Math.floor(random() * allowed.length) % allowed.length];
        } else {
          next[field.key] = randomValue(field, random);
        }
      });
    });
    if (values) rows.push(values);
  });

  while (rows.length < candidateCount) {
    const values = uniqueTuple((next) => {
      attributes.forEach((attribute) => {
        next[attribute.key] = randomValue(attribute, random);
      });
    });
    if (!values) {
      throw new Error(
        `Could not build ${candidateCount.toLocaleString()} unique candidates with the selected attributes.`
      );
    }
    rows.push(values);
  }

  const candidates: Candidate[] = rows.map((values, index) => ({
    id: `candidate-${input.seed}-${index}`,
    name: nameFor(index, values),
    attributes: values,
  }));
  const answer = candidates[0];
  applyAnswerName(candidates, answer, input.answerName);

  const shuffledCandidates = shuffled(candidates, randomFor(input.seed ^ 0x9e3779b9));
  const keyOf = (candidate: Candidate) => tupleKey(candidate.attributes, attributes);
  const answerKey = keyOf(answer);
  const answerCandidate = shuffledCandidates.find((candidate) => keyOf(candidate) === answerKey)!;

  let survivors = shuffledCandidates;
  const clues: DeductionSection["clues"] = [];
  const history: DeductionSection["history"] = [
    { stage: 0, label: "Starting list", remaining: survivors.length, eliminated: 0 },
  ];

  attributes.forEach((attribute, index) => {
    const value = answer.attributes[attribute.key];
    const before = survivors.length;
    survivors = survivors.filter((candidate) => candidate.attributes[attribute.key] === value);
    const eliminated = before - survivors.length;
    clues.push({
      number: index + 1,
      text: `${category.subject} ${attribute.phrase(value)}.`,
      attributeKey: attribute.key,
      attributeLabel: attribute.label,
      value,
      eliminated,
      remaining: survivors.length,
    });
    history.push({
      stage: index + 1,
      label: `After clue ${index + 1}`,
      remaining: survivors.length,
      eliminated,
    });
  });

  const checks: QualityCheck[] = [
    {
      label: "Every candidate is unique",
      passed: new Set(shuffledCandidates.map(keyOf)).size === shuffledCandidates.length,
    },
    {
      label: "The correct answer is present",
      passed: shuffledCandidates.some((candidate) => candidate.id === answerCandidate.id),
    },
    {
      label: "Every clue is true for the answer",
      passed: clues.every((clue) => answer.attributes[clue.attributeKey] === clue.value),
    },
    {
      label: "Clues are not duplicated",
      passed: new Set(clues.map((clue) => clue.text)).size === clues.length,
    },
    {
      label: "Every clue eliminates at least one candidate",
      passed: clues.every((clue) => clue.eliminated > 0),
    },
    {
      label: "Exactly one candidate remains",
      passed: survivors.length === 1 && survivors[0].id === answerCandidate.id,
      detail: `${survivors.length} remaining after clue ${clues.length}`,
    },
  ];

  const prompt = `Use the ${clues.length} clues below to eliminate candidates until one ${schema.noun} remains. Every clue is true for the answer, and the full set of clues leaves exactly one candidate.`;
  const id = `section-${input.seed}-${input.chapterNumber ?? 0}-${input.sectionNumber ?? 0}`;

  return {
    id,
    categoryId: category.id,
    categoryName: category.name,
    subject: category.subject,
    entity: schema.id,
    entityLabel: schema.label,
    prompt,
    difficulty: input.difficulty,
    candidateCount: shuffledCandidates.length,
    answerId: answerCandidate.id,
    candidates: shuffledCandidates,
    attributes,
    clues,
    history,
    rosterMode: schema.rosterMode,
    quality: { valid: checks.every((check) => check.passed), checks },
    seed: input.seed,
  };
}

function findDatasetCluePath(
  candidates: Candidate[],
  attributes: AttributeDef[],
  answer: Candidate,
  clueCount: number
): AttributeDef[] | null {
  type BeamState = {
    survivors: Candidate[];
    used: Set<string>;
    path: AttributeDef[];
    score: number;
  };

  let states: BeamState[] = [{ survivors: candidates, used: new Set(), path: [], score: 0 }];

  for (let step = 0; step < clueCount; step += 1) {
    const remaining = clueCount - step;
    const finalStep = step === clueCount - 1;
    const next: BeamState[] = [];
    const seen = new Set<string>();

    for (const state of states) {
      const before = state.survivors.length;
      if (before < remaining) continue;
      const target = Math.max(
        remaining,
        Math.ceil(before * Math.pow(1 / Math.max(2, before), 1 / remaining))
      );

      for (const attribute of attributes) {
        if (state.used.has(attribute.key)) continue;
        const value = answer.attributes[attribute.key];
        const after = state.survivors.filter((candidate) => candidate.attributes[attribute.key] === value);
        const eliminated = before - after.length;
        if (eliminated <= 0) continue;

        // Each non-final clue must leave enough candidates for the remaining
        // eliminations; the final clue must leave exactly the answer.
        if (finalStep) {
          if (after.length !== 1 || after[0]?.id !== answer.id) continue;
        } else if (after.length <= 1 || after.length < remaining) {
          continue;
        }

        const nextUsed = new Set(state.used);
        nextUsed.add(attribute.key);
        const usedKey = [...nextUsed].sort().join("\u0001");
        if (seen.has(usedKey)) continue;
        seen.add(usedKey);
        next.push({
          survivors: after,
          used: nextUsed,
          path: [...state.path, attribute],
          score: Math.abs(after.length - target),
        });
      }
    }

    if (next.length === 0) return null;
    if (finalStep) {
      for (const state of next) {
        if (
          state.survivors.length === 1 &&
          state.survivors[0]?.id === answer.id &&
          new Set(candidates.map((candidate) => tupleKey(candidate.attributes, state.path))).size === candidates.length
        ) {
          return state.path;
        }
      }
      return null;
    }

    next.sort(
      (a, b) => a.score - b.score || b.survivors.length - a.survivors.length
    );
    // Keep a broad beam so a clue order that reaches one answer only at the
    // final step is not discarded in favour of a shorter, overly narrow one.
    states = next.slice(0, 260);
  }

  return null;
}

function generateDatasetSection(
  input: SectionInput,
  category: CategoryDefinition,
  schema: EntitySchema
): DeductionSection {
  const dataset = input.dataset!;
  if (dataset.entity !== schema.id) {
    throw new Error(
      `The dataset “${dataset.name}” contains ${dataset.entity} candidates, but ${category.name} needs ${schema.label.toLowerCase()} candidates.`
    );
  }

  const clueCount = Math.max(1, Math.round(input.clueCount));
  const attributes = datasetAttributeDefs(dataset, schema);
  const candidates: Candidate[] = dataset.rows.map((row, index) => ({
    id: `candidate-${input.seed}-${index}`,
    name: row.name,
    attributes: row.attributes,
  }));

  if (candidates.length < 2) throw new Error(`The dataset “${dataset.name}” needs at least two candidates.`);
  if (new Set(candidates.map((candidate) => candidate.name.toLowerCase())).size !== candidates.length) {
    throw new Error(`The dataset “${dataset.name}” contains duplicate candidate names.`);
  }
  const fullKeys = candidates.map((candidate) =>
    dataset.columns.map((column) => candidate.attributes[column.key]).join("\u0001")
  );
  if (new Set(fullKeys).size !== fullKeys.length) {
    throw new Error(`The dataset “${dataset.name}” contains candidates with identical attributes.`);
  }
  if (clueCount > attributes.length) {
    throw new Error(`The dataset “${dataset.name}” has only ${attributes.length} attribute columns, so it cannot support ${clueCount} clues.`);
  }

  const ordered = shuffled(candidates, randomFor(input.seed ^ 0x51ed270b));
  let answer: Candidate | null = null;
  let clueAttributes: AttributeDef[] | null = null;
  const attempts = Math.min(ordered.length, 160);

  for (let index = 0; index < attempts; index += 1) {
    const candidate = ordered[index];
    const path = findDatasetCluePath(candidates, attributes, candidate, clueCount);
    if (path) {
      answer = candidate;
      clueAttributes = path;
      break;
    }
  }

  if (!answer || !clueAttributes) {
    throw new Error(
      `The dataset “${dataset.name}” cannot build ${clueCount} clues with exactly one answer. Lower the clue count, add more rows, or add more attribute columns.`
    );
  }

  const shuffledCandidates = shuffled(candidates, randomFor(input.seed ^ 0x9e3779b9));
  const answerCandidate = shuffledCandidates.find((candidate) => candidate.id === answer!.id)!;
  applyAnswerName(shuffledCandidates, answerCandidate, input.answerName);
  let survivors = shuffledCandidates;
  const clues: DeductionSection["clues"] = [];
  const history: DeductionSection["history"] = [
    { stage: 0, label: "Starting list", remaining: survivors.length, eliminated: 0 },
  ];

  clueAttributes.forEach((attribute, index) => {
    const value = answer!.attributes[attribute.key];
    const before = survivors.length;
    survivors = survivors.filter((candidate) => candidate.attributes[attribute.key] === value);
    const eliminated = before - survivors.length;
    clues.push({
      number: index + 1,
      text: `${category.subject} ${attribute.phrase(value)}.`,
      attributeKey: attribute.key,
      attributeLabel: attribute.label,
      value,
      eliminated,
      remaining: survivors.length,
    });
    history.push({
      stage: index + 1,
      label: `After clue ${index + 1}`,
      remaining: survivors.length,
      eliminated,
    });
  });

  const checks: QualityCheck[] = [
    {
      label: "Candidate names are unique",
      passed: new Set(shuffledCandidates.map((candidate) => candidate.name.toLowerCase())).size === shuffledCandidates.length,
    },
    {
      label: "Dataset rows are unique",
      passed: new Set(fullKeys).size === fullKeys.length,
    },
    {
      label: "The correct answer is present",
      passed: shuffledCandidates.some((candidate) => candidate.id === answerCandidate.id),
    },
    {
      label: "Every clue is true for the answer",
      passed: clues.every((clue) => answerCandidate.attributes[clue.attributeKey] === clue.value),
    },
    {
      label: "Clues are not duplicated",
      passed: new Set(clues.map((clue) => clue.text)).size === clues.length,
    },
    {
      label: "Every clue eliminates at least one candidate",
      passed: clues.every((clue) => clue.eliminated > 0),
    },
    {
      label: "Exactly one candidate remains",
      passed: survivors.length === 1 && survivors[0].id === answerCandidate.id,
      detail: `${survivors.length} remaining after clue ${clues.length}`,
    },
  ];

  return {
    id: `section-${input.seed}-${input.chapterNumber ?? 0}-${input.sectionNumber ?? 0}`,
    categoryId: category.id,
    categoryName: category.name,
    subject: category.subject,
    entity: schema.id,
    entityLabel: schema.label,
    prompt: `Use the ${clues.length} clues below to eliminate the ${candidates.length.toLocaleString()} candidates in “${dataset.name}” until one ${schema.noun} remains. Every clue is true for the answer, and the full set of clues leaves exactly one candidate.`,
    difficulty: input.difficulty,
    candidateCount: shuffledCandidates.length,
    answerId: answerCandidate.id,
    candidates: shuffledCandidates,
    attributes: clueAttributes,
    clues,
    history,
    rosterMode: schema.rosterMode,
    quality: { valid: checks.every((check) => check.passed), checks },
    seed: input.seed,
    datasetId: dataset.id,
    datasetName: dataset.name,
  };
}

export function sectionAnswer(section: DeductionSection): Candidate {
  return section.candidates.find((candidate) => candidate.id === section.answerId) ?? section.candidates[0];
}

export function difficultyLabel(difficulty: DeductionDifficulty): string {
  return DIFFICULTY_ORDER[difficulty];
}

export function sectionSummary(section: DeductionSection): string {
  return `${section.categoryName} · ${section.candidateCount.toLocaleString()} candidates · ${section.clues.length} clues`;
}

export function validateSection(section: DeductionSection): QualityCheck[] {
  const answer = sectionAnswer(section);
  let survivors = section.candidates;
  const checks: QualityCheck[] = [];
  checks.push({
    label: "Candidate names are unique",
    passed: new Set(section.candidates.map((candidate) => candidate.name)).size === section.candidates.length,
  });
  checks.push({ label: "The answer exists", passed: Boolean(answer) });
  checks.push({
    label: "Every clue is true for the answer",
    passed: section.clues.every((clue) => answer?.attributes[clue.attributeKey] === clue.value),
  });
  checks.push({
    label: "Clues are not duplicated",
    passed: new Set(section.clues.map((clue) => clue.text)).size === section.clues.length,
  });
  for (const clue of section.clues) {
    survivors = survivors.filter((candidate) => candidate.attributes[clue.attributeKey] === clue.value);
  }
  checks.push({
    label: "Exactly one answer survives the clues",
    passed: survivors.length === 1 && survivors[0].id === answer.id,
    detail: `${survivors.length} surviving`,
  });
  return checks;
}

