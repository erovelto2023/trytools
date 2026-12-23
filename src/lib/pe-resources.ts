/**
 * Give a packed launcher EXE its own icon and Windows file details.
 *
 * The browser runs this before packing. It appends a new resource section to
 * the launcher, points the PE resource table at it and adds:
 *   - RT_ICON (type 3) and RT_GROUP_ICON (type 14) from an .ico file
 *   - RT_VERSION (type 16) with the app name, file name and version
 * Other existing resources (the old icon when no new icon is given) are copied.
 * Pure TypeScript, no Node APIs, so it runs in the browser.
 */

export type ExeDetails = {
  appName: string;
  fileName: string;
  company?: string;
  version?: string;
  iconIco?: Uint8Array | null;
};

const align = (value: number, to: number): number => Math.ceil(value / to) * to;

function u16(bytes: Uint8Array, at: number): number {
  return bytes[at] | (bytes[at + 1] << 8);
}

function u32(bytes: Uint8Array, at: number): number {
  return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
}

type Section = {
  virtualSize: number;
  virtualAddress: number;
  rawSize: number;
  rawPointer: number;
  headerOffset: number;
};

type IconFrame = {
  width: number;
  height: number;
  colors: number;
  planes: number;
  bits: number;
  data: Uint8Array;
};

type ResKey = number | string;

type ResRecord = {
  typeKey: ResKey;
  nameKey: ResKey;
  lang: number;
  codepage: number;
  data: Uint8Array;
};

/* ------------------------------- icon file ------------------------------- */

function parseIco(ico: Uint8Array): IconFrame[] {
  if (!(ico instanceof Uint8Array) || ico.length < 6) {
    throw new Error("The icon file is not a valid .ico file.");
  }
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);
  if (reserved !== 0 || type !== 1 || count < 1 || count > 256 || 6 + count * 16 > ico.length) {
    throw new Error("The icon file is not a valid .ico file.");
  }
  const frames: IconFrame[] = [];
  for (let i = 0; i < count; i += 1) {
    const at = 6 + i * 16;
    const size = view.getUint32(at + 8, true);
    const offset = view.getUint32(at + 12, true);
    if (size === 0 || offset < 6 + count * 16 || offset + size > ico.length) {
      throw new Error("The icon file is damaged.");
    }
    const data = ico.slice(offset, offset + size);
    const isPng = data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
    const isDib = data.length >= 40 && u32(data, 0) >= 40 && u32(data, 0) <= data.length;
    if (!isPng && !isDib) {
      throw new Error("The icon file has an image this tool cannot read.");
    }
    const planes = view.getUint16(at + 4, true);
    const bits = view.getUint16(at + 6, true);
    frames.push({
      width: ico[at],
      height: ico[at + 1],
      colors: ico[at + 2],
      planes: planes || 1,
      bits: bits || 32,
      data,
    });
  }
  return frames;
}

function buildGroupIcon(frames: IconFrame[]): Uint8Array {
  const out = new Uint8Array(6 + frames.length * 14);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, frames.length, true);
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const at = 6 + i * 14;
    out[at] = frame.width;
    out[at + 1] = frame.height;
    out[at + 2] = frame.colors;
    out[at + 3] = 0;
    view.setUint16(at + 4, frame.planes, true);
    view.setUint16(at + 6, frame.bits, true);
    view.setUint32(at + 8, frame.data.length, true);
    view.setUint16(at + 12, i + 1, true);
  }
  return out;
}

/* ------------------------------ version info ------------------------------ */

function utf16z(text: string): Uint8Array {
  const out = new Uint8Array((text.length + 1) * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < text.length; i += 1) view.setUint16(i * 2, text.charCodeAt(i), true);
  view.setUint16(text.length * 2, 0, true);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let length = 0;
  for (const part of parts) length += part.length;
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/**
 * One VS_VERSIONINFO style block: 6-byte header, UTF-16 key with a null,
 * padding to 4, value, padding to 4, then 4-aligned child blocks.
 */
function versionBlock(
  key: string,
  type: number,
  valueLength: number,
  value: Uint8Array | null,
  children: Uint8Array[]
): Uint8Array {
  const keyBytes = utf16z(key);
  const valueStart = align(6 + keyBytes.length, 4);
  const valueEnd = value ? valueStart + value.length : valueStart;
  const childrenStart = align(valueEnd, 4);
  let childLength = 0;
  for (const child of children) childLength += child.length;
  const total = align(childrenStart + childLength, 4);

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, total, true);
  view.setUint16(2, valueLength, true);
  view.setUint16(4, type, true);
  out.set(keyBytes, 6);
  if (value) out.set(value, valueStart);
  let at = childrenStart;
  for (const child of children) {
    out.set(child, at);
    at += child.length;
  }
  return out;
}

function normalizeVersion(raw: string | undefined): [number, number, number, number] {
  const text = (raw ?? "").trim();
  if (!text) return [1, 0, 0, 0];
  const parts = text.split(".").slice(0, 4).map((part) => {
    const trimmed = part.trim();
    if (!/^\d+$/.test(trimmed)) return 0;
    return Math.min(parseInt(trimmed, 10), 65535);
  });
  if (parts.length === 0 || parts.every((n) => n === 0)) return [1, 0, 0, 0];
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 0];
}

function buildVersionInfo(appName: string, fileName: string, company: string, version: number[]): Uint8Array {
  const versionText = version.join(".");
  const internalName = appName.replace(/\.exe$/i, "");

  const strings: [string, string][] = [
    ["CompanyName", company],
    ["FileDescription", appName],
    ["FileVersion", versionText],
    ["InternalName", internalName],
    ["OriginalFilename", fileName],
    ["ProductName", appName],
    ["ProductVersion", versionText],
  ];
  strings.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const stringBlocks = strings.map(([name, value]) =>
    versionBlock(name, 1, value.length + 1, utf16z(value), [])
  );
  const stringTable = versionBlock("040904b0", 1, 0, null, stringBlocks);
  const stringFileInfo = versionBlock("StringFileInfo", 1, 0, null, [stringTable]);

  const translation = new Uint8Array(4);
  const translationView = new DataView(translation.buffer);
  translationView.setUint16(0, 0x0409, true);
  translationView.setUint16(2, 0x04b0, true);
  const varBlock = versionBlock("Translation", 0, 4, translation, []);
  const varFileInfo = versionBlock("VarFileInfo", 1, 0, null, [varBlock]);

  const fixed = new Uint8Array(52);
  const fv = new DataView(fixed.buffer);
  fv.setUint32(0, 0xfeef04bd, true);
  fv.setUint32(4, 0x00010000, true);
  fv.setUint32(8, ((version[0] << 16) | version[1]) >>> 0, true);
  fv.setUint32(12, ((version[2] << 16) | version[3]) >>> 0, true);
  fv.setUint32(16, ((version[0] << 16) | version[1]) >>> 0, true);
  fv.setUint32(20, ((version[2] << 16) | version[3]) >>> 0, true);
  fv.setUint32(24, 0x0000003f, true);
  fv.setUint32(28, 0, true);
  fv.setUint32(32, 0x00040004, true);
  fv.setUint32(36, 1, true);
  fv.setUint32(40, 0, true);
  fv.setUint32(44, 0, true);
  fv.setUint32(48, 0, true);

  return versionBlock("VS_VERSION_INFO", 0, 52, fixed, [stringFileInfo, varFileInfo]);
}

/* --------------------------- resource tree reader -------------------------- */

function rvaToOffset(sections: Section[], rva: number): number | null {
  for (const section of sections) {
    const span = Math.max(section.virtualSize, section.rawSize);
    if (rva >= section.virtualAddress && rva < section.virtualAddress + span) {
      const delta = rva - section.virtualAddress;
      if (delta >= section.rawSize) return null;
      return section.rawPointer + delta;
    }
  }
  return null;
}

type DirEntry = { key: ResKey; dir: boolean; offset: number };

function readDir(bytes: Uint8Array, view: DataView, base: number, offset: number): DirEntry[] {
  const at = base + offset;
  if (at < 0 || at + 16 > bytes.length) throw new Error("The launcher resources are damaged.");
  const named = view.getUint16(at + 12, true);
  const ids = view.getUint16(at + 14, true);
  const count = named + ids;
  if (at + 16 + count * 8 > bytes.length) throw new Error("The launcher resources are damaged.");
  const entries: DirEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const nameField = view.getUint32(at + 16 + i * 8, true);
    const dataField = view.getUint32(at + 20 + i * 8, true);
    let key: ResKey;
    if ((nameField & 0x80000000) !== 0) {
      const stringAt = base + (nameField & 0x7fffffff);
      if (stringAt + 2 > bytes.length) throw new Error("The launcher resources are damaged.");
      const length = view.getUint16(stringAt, true);
      if (stringAt + 2 + length * 2 > bytes.length) throw new Error("The launcher resources are damaged.");
      let text = "";
      for (let j = 0; j < length; j += 1) text += String.fromCharCode(view.getUint16(stringAt + 2 + j * 2, true));
      key = text;
    } else {
      key = nameField;
    }
    entries.push({ key, dir: (dataField & 0x80000000) !== 0, offset: dataField & 0x7fffffff });
  }
  return entries;
}

function readResources(bytes: Uint8Array, view: DataView, sections: Section[], rsrcRva: number): ResRecord[] {
  const base = rvaToOffset(sections, rsrcRva);
  if (base === null) throw new Error("The launcher resources could not be read.");
  const records: ResRecord[] = [];
  for (const typeEntry of readDir(bytes, view, base, 0)) {
    if (!typeEntry.dir) continue;
    for (const nameEntry of readDir(bytes, view, base, typeEntry.offset)) {
      if (!nameEntry.dir) continue;
      for (const langEntry of readDir(bytes, view, base, nameEntry.offset)) {
        if (langEntry.dir) continue;
        const at = base + langEntry.offset;
        if (at + 16 > bytes.length) throw new Error("The launcher resources are damaged.");
        const dataRva = view.getUint32(at, true);
        const size = view.getUint32(at + 4, true);
        const codepage = view.getUint32(at + 8, true);
        const dataAt = rvaToOffset(sections, dataRva);
        if (dataAt === null || dataAt + size > bytes.length) {
          throw new Error("The launcher resources are damaged.");
        }
        records.push({
          typeKey: typeEntry.key,
          nameKey: nameEntry.key,
          lang: typeof langEntry.key === "number" ? langEntry.key : 0,
          codepage,
          data: bytes.slice(dataAt, dataAt + size),
        });
      }
    }
  }
  return records;
}

/* --------------------------- resource tree writer -------------------------- */

function compareKeys(a: ResKey, b: ResKey): number {
  const aNamed = typeof a === "string";
  const bNamed = typeof b === "string";
  if (aNamed !== bNamed) return aNamed ? -1 : 1;
  if (typeof a === "string" && typeof b === "string") {
    const au = a.toUpperCase();
    const bu = b.toUpperCase();
    return au < bu ? -1 : au > bu ? 1 : 0;
  }
  return (a as number) - (b as number);
}

function mapKey(key: ResKey): string {
  return typeof key === "string" ? `s:${key}` : `n:${key}`;
}

type LeafNode = { key: number; record: ResRecord; entryOffset: number; blobOffset: number };
type NameNode = { key: ResKey; leaves: LeafNode[]; dirOffset: number };
type TypeNode = { key: ResKey; names: NameNode[]; dirOffset: number };

type DirWrite = { key: ResKey; target: number; isDir: boolean };

/** Build a resource tree (root -> type -> name -> language -> data entry). */
function buildResourceSection(records: ResRecord[], baseRva: number): Uint8Array {
  const typeMap = new Map<string, TypeNode>();
  for (const record of records) {
    const tKey = mapKey(record.typeKey);
    let type = typeMap.get(tKey);
    if (!type) {
      type = { key: record.typeKey, names: [], dirOffset: 0 };
      typeMap.set(tKey, type);
    }
    const nKey = mapKey(record.nameKey);
    let name = type.names.find((item) => mapKey(item.key) === nKey);
    if (!name) {
      name = { key: record.nameKey, leaves: [], dirOffset: 0 };
      type.names.push(name);
    }
    name.leaves.push({ key: record.lang, record, entryOffset: 0, blobOffset: 0 });
  }

  const types = Array.from(typeMap.values()).sort((a, b) => compareKeys(a.key, b.key));
  for (const type of types) {
    type.names.sort((a, b) => compareKeys(a.key, b.key));
    for (const name of type.names) {
      name.leaves.sort((a, b) => a.key - b.key);
    }
  }

  let cursor = 0;
  const rootOffset = cursor;
  cursor += 16 + 8 * types.length;
  for (const type of types) {
    type.dirOffset = cursor;
    cursor += 16 + 8 * type.names.length;
  }
  for (const type of types) {
    for (const name of type.names) {
      name.dirOffset = cursor;
      cursor += 16 + 8 * name.leaves.length;
    }
  }

  /* Named entries (rare) store a UTF-16 string in the section. */
  const stringOffsets = new Map<string, number>();
  const addString = (key: ResKey): void => {
    if (typeof key !== "string" || stringOffsets.has(key)) return;
    stringOffsets.set(key, cursor);
    cursor += 2 + key.length * 2;
  };
  for (const type of types) {
    addString(type.key);
    for (const name of type.names) addString(name.key);
  }

  const leaves: LeafNode[] = [];
  for (const type of types) {
    for (const name of type.names) {
      for (const leaf of name.leaves) {
        leaf.entryOffset = cursor;
        cursor += 16;
        leaves.push(leaf);
      }
    }
  }
  for (const leaf of leaves) {
    leaf.blobOffset = cursor;
    cursor = align(cursor + leaf.record.data.length, 4);
  }

  const out = new Uint8Array(cursor);
  const view = new DataView(out.buffer);

  const writeDir = (offset: number, entries: DirWrite[]): void => {
    const named = entries.filter((entry) => typeof entry.key === "string").sort((a, b) => compareKeys(a.key, b.key));
    const ids = entries
      .filter((entry) => typeof entry.key === "number")
      .sort((a, b) => (a.key as number) - (b.key as number));
    view.setUint16(offset + 12, named.length, true);
    view.setUint16(offset + 14, ids.length, true);
    let at = offset + 16;
    for (const entry of [...named, ...ids]) {
      const nameField =
        typeof entry.key === "string"
          ? (0x80000000 + (stringOffsets.get(entry.key) as number)) >>> 0
          : entry.key;
      const target = (entry.isDir ? 0x80000000 : 0) + entry.target;
      view.setUint32(at, nameField, true);
      view.setUint32(at + 4, target >>> 0, true);
      at += 8;
    }
  };

  writeDir(
    rootOffset,
    types.map((type) => ({ key: type.key, target: type.dirOffset, isDir: true }))
  );
  for (const type of types) {
    writeDir(
      type.dirOffset,
      type.names.map((name) => ({ key: name.key, target: name.dirOffset, isDir: true }))
    );
    for (const name of type.names) {
      writeDir(
        name.dirOffset,
        name.leaves.map((leaf) => ({ key: leaf.key, target: leaf.entryOffset, isDir: false }))
      );
    }
  }

  for (const [text, offset] of stringOffsets) {
    view.setUint16(offset, text.length, true);
    for (let i = 0; i < text.length; i += 1) view.setUint16(offset + 2 + i * 2, text.charCodeAt(i), true);
  }

  for (const leaf of leaves) {
    view.setUint32(leaf.entryOffset, baseRva + leaf.blobOffset, true);
    view.setUint32(leaf.entryOffset + 4, leaf.record.data.length, true);
    view.setUint32(leaf.entryOffset + 8, leaf.record.codepage, true);
    view.setUint32(leaf.entryOffset + 12, 0, true);
    out.set(leaf.record.data, leaf.blobOffset);
  }

  return out;
}

/* --------------------------------- patcher -------------------------------- */

/** Replace the EXE icon and file details. Returns a new array; the input is not changed. */
export function applyExeResources(launcher: Uint8Array, details: ExeDetails): Uint8Array {
  if (!(launcher instanceof Uint8Array) || launcher.length < 0x40 || launcher[0] !== 0x4d || launcher[1] !== 0x5a) {
    throw new Error("The launcher file is not a Windows EXE.");
  }
  const view = new DataView(launcher.buffer, launcher.byteOffset, launcher.byteLength);
  const peOffset = view.getUint32(0x3c, true);
  if (peOffset + 24 > launcher.length || view.getUint32(peOffset, true) !== 0x00004550) {
    throw new Error("The launcher file is not a Windows EXE.");
  }
  const coff = peOffset + 4;
  const sectionCount = view.getUint16(coff + 2, true);
  const optionalSize = view.getUint16(coff + 16, true);
  const optional = coff + 20;
  if (sectionCount < 1 || optional + optionalSize > launcher.length) {
    throw new Error("The launcher file is not a Windows EXE.");
  }
  const magic = view.getUint16(optional, true);
  const is64 = magic === 0x020b;
  if (magic !== 0x010b && !is64) throw new Error("The launcher file is an unknown EXE format.");

  const dirCountAt = optional + (is64 ? 108 : 92);
  const dirStart = optional + (is64 ? 112 : 96);
  const numberOfDirectories = view.getUint32(dirCountAt, true);
  if (numberOfDirectories <= 2 || dirStart + 3 * 8 > optional + optionalSize) {
    throw new Error("The launcher file has no room for a resource table.");
  }

  const sectionAlign = view.getUint32(optional + 32, true);
  const fileAlign = view.getUint32(optional + 36, true);
  if (
    fileAlign < 0x200 ||
    fileAlign > 0x10000 ||
    (fileAlign & (fileAlign - 1)) !== 0 ||
    sectionAlign < fileAlign ||
    (sectionAlign & (sectionAlign - 1)) !== 0
  ) {
    throw new Error("The launcher file has an unsupported section layout.");
  }

  const sectionTable = optional + optionalSize;
  if (sectionTable + sectionCount * 40 > launcher.length) {
    throw new Error("The launcher file is not a Windows EXE.");
  }

  const sections: Section[] = [];
  for (let i = 0; i < sectionCount; i += 1) {
    const headerOffset = sectionTable + i * 40;
    sections.push({
      virtualSize: view.getUint32(headerOffset + 8, true),
      virtualAddress: view.getUint32(headerOffset + 12, true),
      rawSize: view.getUint32(headerOffset + 16, true),
      rawPointer: view.getUint32(headerOffset + 20, true),
      headerOffset,
    });
  }

  /* Read and check the icon first, so a bad file fails before any work. */
  let frames: IconFrame[] | null = null;
  if (details.iconIco !== undefined && details.iconIco !== null) {
    frames = parseIco(details.iconIco);
  }

  const appName = (details.appName ?? "").trim() || "My App";
  const fileName = (details.fileName ?? "").trim() || `${appName}.exe`;
  const company = (details.company ?? "").trim() || "TryTools";
  const version = normalizeVersion(details.version);

  /* Copy the resources from the current resource table (except what is replaced). */
  const oldRsrcRva = view.getUint32(dirStart + 2 * 8, true);
  const oldRsrcSize = view.getUint32(dirStart + 2 * 8 + 4, true);
  let existing: ResRecord[] = [];
  if (oldRsrcRva !== 0 && oldRsrcSize !== 0) {
    existing = readResources(launcher, view, sections, oldRsrcRva);
  }

  const replaced = new Set<number>([16]);
  if (frames) {
    replaced.add(3);
    replaced.add(14);
  }
  const records: ResRecord[] = existing.filter(
    (record) => typeof record.typeKey !== "number" || !replaced.has(record.typeKey)
  );
  records.push({
    typeKey: 16,
    nameKey: 1,
    lang: 0x0409,
    codepage: 1200,
    data: buildVersionInfo(appName, fileName, company, version),
  });
  if (frames) {
    for (let i = 0; i < frames.length; i += 1) {
      records.push({
        typeKey: 3,
        nameKey: i + 1,
        lang: 0x0409,
        codepage: 0,
        data: frames[i].data,
      });
    }
    records.push({
      typeKey: 14,
      nameKey: 1,
      lang: 0x0409,
      codepage: 0,
      data: buildGroupIcon(frames),
    });
  }

  let imageEnd = 0;
  let rawEnd = 0;
  let firstRaw = 0;
  for (const section of sections) {
    imageEnd = Math.max(imageEnd, section.virtualAddress + Math.max(section.virtualSize, section.rawSize));
    if (section.rawSize > 0 && section.rawPointer > 0) {
      rawEnd = Math.max(rawEnd, section.rawPointer + section.rawSize);
      firstRaw = firstRaw === 0 ? section.rawPointer : Math.min(firstRaw, section.rawPointer);
    }
  }
  const headerEnd = sectionTable + sectionCount * 40;
  if (firstRaw === 0) firstRaw = align(headerEnd, fileAlign);
  if (firstRaw < headerEnd) throw new Error("The launcher file has an unsupported section layout.");

  const sizeOfHeaders = view.getUint32(optional + 60, true);
  const firstData = Math.min(firstRaw, sizeOfHeaders > 0 ? Math.max(sizeOfHeaders, headerEnd) : firstRaw);
  /* Room for one more 40-byte section header? If not, shift all raw data. */
  const shift = headerEnd + 40 > firstData ? align(headerEnd + 40 - firstData, fileAlign) : 0;

  const newRva = align(imageEnd, sectionAlign);
  const resourceBlob = buildResourceSection(records, newRva);
  const newRawSize = align(resourceBlob.length, fileAlign);

  const baseEnd = Math.max(rawEnd, launcher.length);
  const newRawPointer = align(baseEnd, fileAlign) + shift;
  const out = new Uint8Array(newRawPointer + newRawSize);
  if (shift === 0) {
    out.set(launcher, 0);
  } else {
    out.set(launcher.subarray(0, firstData), 0);
    out.set(launcher.subarray(firstData), firstData + shift);
  }

  const outView = new DataView(out.buffer);
  for (const section of sections) {
    if (section.rawSize > 0 && section.rawPointer > 0) {
      outView.setUint32(section.headerOffset + 20, section.rawPointer + shift, true);
    }
  }

  /* New section header, in the header gap or the shifted free space. */
  const name = ".rsrc2";
  const header = headerEnd;
  for (let i = 0; i < 8; i += 1) out[header + i] = i < name.length ? name.charCodeAt(i) : 0;
  outView.setUint32(header + 8, resourceBlob.length, true);
  outView.setUint32(header + 12, newRva, true);
  outView.setUint32(header + 16, newRawSize, true);
  outView.setUint32(header + 20, newRawPointer, true);
  outView.setUint32(header + 24, 0, true);
  outView.setUint32(header + 28, 0, true);
  outView.setUint16(header + 32, 0, true);
  outView.setUint16(header + 34, 0, true);
  outView.setUint32(header + 36, 0x40000040, true);
  out.set(resourceBlob, newRawPointer);

  /* PE headers. */
  outView.setUint16(coff + 2, sectionCount + 1, true);
  outView.setUint32(optional + 56, newRva + align(resourceBlob.length, sectionAlign), true);
  const newHeadersSize = Math.max(
    (sizeOfHeaders || firstRaw) + shift,
    align(headerEnd + 40, fileAlign)
  );
  outView.setUint32(optional + 60, newHeadersSize, true);
  outView.setUint32(optional + 64, 0, true); /* CheckSum: zero means "not checked". */
  outView.setUint32(dirStart + 2 * 8, newRva, true);
  outView.setUint32(dirStart + 2 * 8 + 4, resourceBlob.length, true);
  return out;
}
