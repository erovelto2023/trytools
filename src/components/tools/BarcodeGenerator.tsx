"use client";

import { useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { DownloadLink, ErrorNote, Hint, Input, Segmented, Toggle, ToolPanel } from "./ui";
import { createBarcode, type BarcodeSymbology } from "@/lib/barcode";

const SAMPLES: Record<BarcodeSymbology, string> = {
  ean13: "590123412345",
  upca: "03600029145",
  code39: "TRYTOOLS-001",
};

export default function BarcodeGenerator() {
  const [symbology, setSymbology] = useState<BarcodeSymbology>("ean13");
  const [value, setValue] = useState(SAMPLES.ean13);
  const [moduleWidth, setModuleWidth] = useState("2");
  const [height, setHeight] = useState("90");
  const [showText, setShowText] = useState(true);

  const result = useMemo(
    () =>
      createBarcode(symbology, value, {
        moduleWidth: Number(moduleWidth) || 2,
        height: Number(height) || 90,
        showText,
      }),
    [symbology, value, moduleWidth, height, showText]
  );

  function printBarcode() {
    if (!result.ok) return;
    const win = window.open("", "_blank", "width=720,height=520");
    if (!win) return;
    win.document.write(
      `<!doctype html><html><head><title>Barcode ${result.value}</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;font-family:Arial,sans-serif}svg{max-width:100%;height:auto}</style></head><body>${result.svg}<script>window.onload=function(){window.focus();window.print();}</script></body></html>`
    );
    win.document.close();
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <span className="label">Barcode type</span>
            <Segmented
              value={symbology}
              onChange={(next) => {
                const type = next as BarcodeSymbology;
                setSymbology(type);
                setValue(SAMPLES[type]);
              }}
              options={[
                { value: "ean13", label: "EAN-13" },
                { value: "upca", label: "UPC-A" },
                { value: "code39", label: "Code 39" },
              ]}
            />
          </div>

          <Input
            label={symbology === "code39" ? "Code value (letters, numbers, - . $ / + %)" : "Numbers"}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={SAMPLES[symbology]}
            hint={
              symbology === "ean13"
                ? "Enter 12 digits and the check digit is added, or 13 digits with a valid check digit."
                : symbology === "upca"
                  ? "Enter 11 digits and the check digit is added, or 12 digits with a valid check digit."
                  : "A–Z, 0–9, space and - . $ / + %. Up to 40 characters."
            }
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Bar thickness (module width, px)"
              type="number"
              min={1}
              max={6}
              value={moduleWidth}
              onChange={(event) => setModuleWidth(event.target.value)}
            />
            <Input
              label="Bar height (px)"
              type="number"
              min={30}
              max={240}
              value={height}
              onChange={(event) => setHeight(event.target.value)}
            />
          </div>

          <Toggle label="Show numbers under the barcode" checked={showText} onChange={setShowText} />

          <Hint>
            Use EAN-13 for retail products in Europe and most of the world. Use UPC-A for North America. Use Code 39
            for internal SKUs that contain letters. Check the code with a scanner before you print a full run.
          </Hint>
        </div>

        <div>
          <span className="label">Preview</span>
          {result.ok ? (
            <>
              <div className="grid min-h-56 place-items-center overflow-auto rounded-2xl border border-slate-200 bg-white p-4">
                <div className="max-w-full" dangerouslySetInnerHTML={{ __html: result.svg }} />
              </div>
              <div className="mt-2 text-center text-[12px] text-slate-500">
                {result.symbology === "code39" ? "Code 39" : result.symbology === "upca" ? "UPC-A" : "EAN-13"}:{" "}
                <span className="font-mono text-slate-700">{result.displayValue}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <DownloadLink
                  href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`}
                  filename={`barcode-${result.symbology}-${result.value}.svg`}
                  label="Download SVG"
                />
                <button type="button" onClick={printBarcode} className="btn-secondary">
                  <Printer className="h-4 w-4" /> Print
                </button>
              </div>
            </>
          ) : (
            <div className="mt-2">
              <ErrorNote message={result.error} />
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}
