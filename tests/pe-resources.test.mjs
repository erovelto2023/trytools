import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyExeResources } from "../src/lib/pe-resources.ts";
import { buildSiteZip, collectSiteFiles, packExe } from "../src/lib/html-to-exe.ts";

const launcherPath = fileURLToPath(new URL("../public/downloads/html-to-exe/launcher.bin", import.meta.url));

/** A 16x16 solid red icon with one 32-bit BMP DIB frame. */
function redIco(size = 16) {
  const header = 40;
  const xor = size * size * 4;
  const andRow = Math.ceil(size / 32) * 4;
  const andSize = andRow * size;
  const frame = Buffer.alloc(header + xor + andSize);
  frame.writeUInt32LE(40, 0);
  frame.writeInt32LE(size, 4);
  frame.writeInt32LE(size * 2, 8);
  frame.writeUInt16LE(1, 12);
  frame.writeUInt16LE(32, 14);
  frame.writeUInt32LE(xor + andSize, 20);
  let at = header;
  for (let i = 0; i < size * size; i += 1) {
    frame[at++] = 0;
    frame[at++] = 0;
    frame[at++] = 255;
    frame[at++] = 255;
  }
  const ico = Buffer.alloc(22 + frame.length);
  ico.writeUInt16LE(0, 0);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(1, 4);
  ico[6] = size;
  ico[7] = size;
  ico.writeUInt16LE(1, 10);
  ico.writeUInt16LE(32, 12);
  ico.writeUInt32LE(frame.length, 14);
  ico.writeUInt32LE(22, 18);
  frame.copy(ico, 22);
  return new Uint8Array(ico);
}

/** An icon with one PNG-compressed 256x256 frame. */
function pngIco() {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(24, 7)]);
  const ico = Buffer.alloc(22 + png.length);
  ico.writeUInt16LE(0, 0);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(1, 4);
  ico[6] = 0;
  ico[7] = 0;
  ico.writeUInt16LE(1, 10);
  ico.writeUInt16LE(32, 12);
  ico.writeUInt32LE(png.length, 14);
  ico.writeUInt32LE(22, 18);
  png.copy(ico, 22);
  return new Uint8Array(ico);
}

/** A small fake PE32 file with one section, used for structure tests. */
function fakePe({ noRoomForHeader = false } = {}) {
  const lfanew = noRoomForHeader ? 0x80 : 0x40;
  const optSize = 224;
  const sectionCount = noRoomForHeader ? 3 : 1;
  const bytes = Buffer.alloc(0x400);
  bytes.write("MZ", 0, "latin1");
  bytes.writeUInt32LE(lfanew, 0x3c);
  bytes.write("PE\0\0", lfanew, "latin1");
  const coff = lfanew + 4;
  bytes.writeUInt16LE(0x14c, coff);
  bytes.writeUInt16LE(sectionCount, coff + 2);
  bytes.writeUInt16LE(optSize, coff + 16);
  bytes.writeUInt16LE(0x0102, coff + 18);
  const optional = coff + 20;
  bytes.writeUInt16LE(0x010b, optional);
  bytes.writeUInt32LE(0x2000, optional + 32);
  bytes.writeUInt32LE(0x200, optional + 36);
  bytes.writeUInt32LE(0x200, optional + 60);
  bytes.writeUInt32LE(16, optional + 92);
  const table = optional + optSize;
  const count = noRoomForHeader ? 3 : 1;
  for (let i = 0; i < count; i += 1) {
    const at = table + i * 40;
    bytes.write(`.s${i}`, at, "latin1");
    bytes.writeUInt32LE(0x10, at + 8);
    bytes.writeUInt32LE(0x1000 + i * 0x1000, at + 12);
    bytes.writeUInt32LE(0x200, at + 16);
    bytes.writeUInt32LE(0x200 * (i + 1), at + 20);
    bytes.writeUInt32LE(0x60000020, at + 36);
  }
  return new Uint8Array(bytes);
}

function readHeaders(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lfanew = view.getUint32(0x3c, true);
  const coff = lfanew + 4;
  const sectionCount = view.getUint16(coff + 2, true);
  const optional = coff + 20;
  const sectionAlign = view.getUint32(optional + 32, true);
  const fileAlign = view.getUint32(optional + 36, true);
  const sizeOfImage = view.getUint32(optional + 56, true);
  const sizeOfHeaders = view.getUint32(optional + 60, true);
  const dirStart = optional + 96;
  const rsrcRva = view.getUint32(dirStart + 2 * 8, true);
  const rsrcSize = view.getUint32(dirStart + 2 * 8 + 4, true);
  const table = optional + view.getUint16(coff + 16, true);
  const sections = [];
  for (let i = 0; i < sectionCount; i += 1) {
    const at = table + i * 40;
    let name = "";
    for (let j = 0; j < 8 && bytes[at + j]; j += 1) name += String.fromCharCode(bytes[at + j]);
    sections.push({
      name,
      virtualSize: view.getUint32(at + 8, true),
      virtualAddress: view.getUint32(at + 12, true),
      rawSize: view.getUint32(at + 16, true),
      rawPointer: view.getUint32(at + 20, true),
    });
  }
  return { sectionCount, sectionAlign, fileAlign, sizeOfImage, sizeOfHeaders, rsrcRva, rsrcSize, sections };
}

test("a bad icon is refused with a clear error", () => {
  const pe = fakePe();
  assert.throws(
    () => applyExeResources(pe, { appName: "App", fileName: "App.exe", iconIco: new Uint8Array([1, 2, 3, 4]) }),
    /valid \.ico/
  );
  assert.throws(
    () => applyExeResources(new Uint8Array([0x4d, 0x5a, 0, 0]), { appName: "App", fileName: "App.exe" }),
    /not a Windows EXE/
  );
});

test("the patcher adds the icon and version resources and keeps the input intact", () => {
  const original = fakePe();
  const copy = original.slice();
  const patched = applyExeResources(original, {
    appName: "Test App",
    fileName: "Test App.exe",
    iconIco: redIco(16),
  });

  assert.deepEqual([...original], [...copy], "the input array is not changed");
  assert.notEqual(patched, original);
  assert.equal(patched[0], 0x4d);
  assert.equal(patched[1], 0x5a);

  const before = readHeaders(original);
  const after = readHeaders(patched);
  assert.equal(after.sectionCount, before.sectionCount + 1);
  assert.equal(after.sections.at(-1).name, ".rsrc2");
  assert.equal(after.rsrcRva, after.sections.at(-1).virtualAddress);
  assert.ok(after.rsrcSize > 16 * 14, "the resource table has the new icon");
  assert.ok(after.sections.at(-1).rawPointer + after.sections.at(-1).rawSize <= patched.length);
  assert.ok(after.sizeOfImage >= after.rsrcRva + after.rsrcSize);
  assert.equal(after.sizeOfImage % after.sectionAlign, 0);
  assert.equal(after.sizeOfHeaders % after.fileAlign, 0);
});

test("PNG icon frames are accepted and moved into the resource section", () => {
  const patched = applyExeResources(fakePe(), {
    appName: "Png App",
    fileName: "Png App.exe",
    iconIco: pngIco(),
  });
  const headers = readHeaders(patched);
  const section = headers.sections.at(-1);
  const raw = patched.subarray(section.rawPointer, section.rawPointer + section.rawSize);
  assert.ok(Buffer.from(raw).includes(Buffer.from("PNG", "latin1")), "the PNG frame bytes are in the new section");
});

test("raw sections shift when no header room is free", () => {
  const original = fakePe({ noRoomForHeader: true });
  const before = readHeaders(original);
  const patched = applyExeResources(original, {
    appName: "Shift App",
    fileName: "Shift App.exe",
    iconIco: null,
  });
  const after = readHeaders(patched);
  assert.equal(after.sectionCount, before.sectionCount + 1);
  assert.equal(after.sizeOfHeaders, before.sizeOfHeaders + 0x200);
  for (let i = 0; i < before.sectionCount; i += 1) {
    assert.equal(after.sections[i].rawPointer, before.sections[i].rawPointer + 0x200);
    assert.equal(after.sections[i].virtualAddress, before.sections[i].virtualAddress);
  }
  /* The first section's bytes moved but did not change. */
  const originalFirst = original.subarray(0x200, 0x400);
  const moved = patched.subarray(0x400, 0x600);
  assert.deepEqual([...moved], [...originalFirst]);
  assert.equal(after.sections.at(-1).name, ".rsrc2");
});

function runVersionScript(work, exePath) {
  const script = join(work, "describe.ps1");
  writeFileSync(
    script,
    [
      "param([string]$ExePath)",
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "$v = (Get-Item -LiteralPath $ExePath).VersionInfo",
      "Write-Output ('FileDescription=' + $v.FileDescription)",
      "Write-Output ('ProductName=' + $v.ProductName)",
      "Write-Output ('CompanyName=' + $v.CompanyName)",
      "Write-Output ('OriginalFilename=' + $v.OriginalFilename)",
      "Write-Output ('InternalName=' + $v.InternalName)",
      "Write-Output ('FileVersion=' + $v.FileVersion)",
      "Add-Type -AssemblyName System.Drawing",
      "$icon = [System.Drawing.Icon]::ExtractAssociatedIcon($ExePath)",
      "$bmp = $icon.ToBitmap()",
      "$c = $bmp.GetPixel([int]($bmp.Width / 2), [int]($bmp.Height / 2))",
      "Write-Output ('IconPixel=' + $c.R + ',' + $c.G + ',' + $c.B)",
    ].join("\r\n")
  );
  const run = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-ExePath", exePath],
    { encoding: "utf8", timeout: 60000 }
  );
  assert.equal(run.status, 0, run.stderr || run.stdout);
  const out = {};
  for (const line of run.stdout.split(/\r?\n/)) {
    const eq = line.indexOf("=");
    if (eq > 0) out[line.slice(0, eq)] = line.slice(eq + 1).trim();
  }
  return out;
}

test("the real launcher keeps working with a new icon and file details", async (t) => {
  if (process.platform !== "win32") {
    t.skip("the launcher is a Windows program");
    return;
  }
  if (!existsSync(launcherPath)) {
    t.skip("launcher.bin is not built. Run npm run build:html-to-exe-launcher");
    return;
  }
  const launcher = new Uint8Array(readFileSync(launcherPath));
  const originalCopy = launcher.slice();
  const work = mkdtempSync(join(tmpdir(), "pe-resources-test-"));
  const extracted = [];
  try {
    const site = collectSiteFiles([
      {
        path: "IconTest/index.html",
        data: "<!doctype html><title>Icon Test</title><h1>Icon Test</h1>",
        size: 58,
      },
    ]);
    const zip = await buildSiteZip(site.files);

    for (const variant of ["icon", "no-icon"]) {
      const details = {
        appName: "Icon Test App",
        fileName: "Icon Test App.exe",
        iconIco: variant === "icon" ? redIco(16) : null,
      };
      const patchedLauncher = applyExeResources(launcher, details);
      /* packExe joins launcher + zip + footer; use the real one from the tool. */
      const exe = packExe(patchedLauncher, zip);
      const exePath = join(work, `${variant}.exe`);
      writeFileSync(exePath, exe);

      const report = join(work, `${variant}-check.txt`);
      const check = spawnSync(exePath, ["--check", report], { timeout: 30000, encoding: "utf8" });
      assert.equal(check.status, 0, check.stderr || check.error?.message || `launcher check failed (${variant})`);
      const index = readFileSync(report, "utf8").trim();
      extracted.push(dirname(index));
      assert.ok(existsSync(index), "the patched EXE is still a working launcher");
      assert.match(readFileSync(index, "utf8"), /Icon Test/);

      const info = runVersionScript(work, exePath);
      assert.equal(info.FileDescription, "Icon Test App");
      assert.equal(info.ProductName, "Icon Test App");
      assert.equal(info.CompanyName, "TryTools");
      assert.equal(info.OriginalFilename, "Icon Test App.exe");
      assert.equal(info.InternalName, "Icon Test App");
      assert.equal(info.FileVersion, "1.0.0.0");

      const pixel = (info.IconPixel || "").split(",").map(Number);
      assert.equal(pixel.length, 3, `icon pixel is read (${info.IconPixel})`);
      if (variant === "icon") {
        assert.ok(pixel[0] > 200 && pixel[1] < 60 && pixel[2] < 60, `the EXE shows the new red icon (${info.IconPixel})`);
      } else {
        assert.ok(!(pixel[0] > 200 && pixel[1] < 60 && pixel[2] < 60), `the old icon is kept (${info.IconPixel})`);
      }
    }
  } finally {
    for (const dir of extracted) {
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
      } catch {
        /* Cache cleanup is best effort. */
      }
    }
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    assert.deepEqual([...launcher], [...originalCopy], "the launcher bytes were not changed");
  }
});
