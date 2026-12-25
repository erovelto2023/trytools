"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import {
  CopyButton,
  DownloadLink,
  ErrorNote,
  Hint,
  Input,
  Select,
  Segmented,
  TextArea,
  ToolPanel,
} from "./ui";
import {
  SHOPIFY_SOURCE_FIELDS,
  autoMapColumns,
  buildShopifyCsv,
  generateAmazonListing,
  generateProductDescription,
  generateSkus,
  parseTable,
  type ProductTone,
  type ShopifyFieldKey,
  type ShopifyMapping,
  type Table,
} from "@/lib/seller-tools";
import { readSpreadsheet } from "@/lib/xlsx-table";

/* ------------------------------------------------------------------ */
/* Product Description Generator                                       */
/* ------------------------------------------------------------------ */

export function ProductDescriptionGenerator() {
  const [name, setName] = useState("Insulated Stainless Steel Water Bottle");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("water bottle");
  const [audience, setAudience] = useState("busy commuters and gym-goers");
  const [tone, setTone] = useState<ProductTone>("professional");
  const [features, setFeatures] = useState(
    "Double-wall vacuum insulation keeps drinks cold for 24 hours\nLeak-proof lid with a carry loop\nBPA-free stainless steel body\nFits most car cup holders"
  );
  const [specs, setSpecs] = useState("Capacity: 750 ml\nWeight: 340 g\nMaterials: 18/8 stainless steel");
  const [keywords, setKeywords] = useState("insulated water bottle, reusable bottle, gym bottle");

  const result = useMemo(
    () =>
      generateProductDescription({
        name,
        brand,
        category,
        audience,
        tone,
        features,
        specs,
        keywords,
      }),
    [name, brand, category, audience, tone, features, specs, keywords]
  );

  const fullText = [result.title, "", result.description, result.bullets.length ? `\n${result.bullets.map((bullet) => `• ${bullet}`).join("\n")}` : ""]
    .join("\n")
    .trim();

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input label="Product name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Ceramic Coffee Mug" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Brand (optional)" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="e.g. Northwind" />
            <Input label="Product category" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. coffee mug" />
          </div>
          <Input label="Target customer (optional)" value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="e.g. home baristas" />
          <div>
            <span className="label">Tone</span>
            <Segmented
              value={tone}
              onChange={(value) => setTone(value as ProductTone)}
              options={[
                { value: "professional", label: "Professional" },
                { value: "friendly", label: "Friendly" },
                { value: "luxury", label: "Luxury" },
                { value: "playful", label: "Playful" },
              ]}
            />
          </div>
          <TextArea
            label="Features (one per line)"
            rows={4}
            value={features}
            onChange={(event) => setFeatures(event.target.value)}
            placeholder="Dishwasher safe&#10;Large 400 ml capacity"
          />
          <TextArea
            label="Specifications (one per line, optional)"
            rows={3}
            value={specs}
            onChange={(event) => setSpecs(event.target.value)}
            placeholder="Material: ceramic&#10;Capacity: 400 ml"
          />
          <Input
            label="Keywords (optional, comma separated)"
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            placeholder="coffee mug, ceramic mug"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="label mb-0">Generated description</span>
            <CopyButton value={fullText} label="Copy all" />
          </div>
          {result.description ? (
            <div className="mt-2 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                {result.title && <p className="text-base font-semibold text-slate-900">{result.title}</p>}
                <div className="mt-2 space-y-3 text-sm leading-6 whitespace-pre-wrap text-slate-700">
                  {result.description}
                </div>
              </div>
              {result.bullets.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Bullet points</p>
                    <CopyButton value={result.bullets.map((bullet) => `• ${bullet}`).join("\n")} label="Copy bullets" />
                  </div>
                  <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-700">
                    {result.bullets.map((bullet, index) => (
                      <li key={index} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Enter a product name to generate a description.</p>
          )}
          <div className="mt-3">
            <Hint>Descriptions are built from the details you enter. Check them before you publish.</Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Amazon Listing Generator                                            */
/* ------------------------------------------------------------------ */

export function AmazonListingGenerator() {
  const [name, setName] = useState("Insulated Stainless Steel Water Bottle");
  const [brand, setBrand] = useState("Northwind");
  const [audience, setAudience] = useState("commuters and gym-goers");
  const [features, setFeatures] = useState(
    "Double-wall insulation keeps drinks cold for 24 hours\nLeak-proof lid with carry loop\nBPA-free 18/8 stainless steel\nFits most car cup holders\nWide mouth for easy cleaning"
  );
  const [specs, setSpecs] = useState("Capacity: 750 ml\nWeight: 340 g\nColour: Matte Black");
  const [keywords, setKeywords] = useState(
    "insulated water bottle, reusable water bottle, gym bottle, stainless steel bottle, leak proof bottle, cold water flask"
  );

  const result = useMemo(
    () => generateAmazonListing({ name, brand, audience, features, specs, keywords }),
    [name, brand, audience, features, specs, keywords]
  );

  const allText = result.title
    ? `TITLE\n${result.title}\n\nBULLET POINTS\n${result.bullets.map((bullet) => `• ${bullet}`).join("\n")}\n\nDESCRIPTION\n${result.description}\n\nSEARCH TERMS\n${result.searchTerms}`
    : "";

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input label="Product name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Ceramic Coffee Mug" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Brand" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="e.g. Northwind" />
            <Input label="Target customer" value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="e.g. home baristas" />
          </div>
          <TextArea
            label="Key features (one per line)"
            rows={5}
            value={features}
            onChange={(event) => setFeatures(event.target.value)}
            placeholder="Leak-proof lid&#10;Dishwasher safe"
            hint="Up to 5 features become your bullet points."
          />
          <TextArea
            label="Specifications (one per line, optional)"
            rows={3}
            value={specs}
            onChange={(event) => setSpecs(event.target.value)}
            placeholder="Material: ceramic&#10;Capacity: 400 ml"
          />
          <TextArea
            label="Backend keywords (comma separated)"
            rows={3}
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            placeholder="coffee mug, ceramic mug, tea cup"
            hint="Words already in the title are removed. The result stays under 250 characters."
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="label mb-0">Listing draft</span>
            <CopyButton value={allText} label="Copy all" />
          </div>
          {result.title ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Title</p>
                  <span className="text-[11px] text-slate-400">{result.title.length}/200</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 font-medium text-slate-900">{result.title}</p>
                <div className="mt-3">
                  <CopyButton value={result.title} label="Copy title" />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Bullet points</p>
                  <CopyButton value={result.bullets.map((bullet) => `• ${bullet}`).join("\n")} label="Copy bullets" />
                </div>
                <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-700">
                  {result.bullets.map((bullet, index) => (
                    <li key={index}>
                      <span className="text-slate-400">{index + 1}.</span> {bullet}
                      <span className="ml-2 text-[11px] text-slate-400">{bullet.length}/250</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Description</p>
                  <span className="text-[11px] text-slate-400">{result.description.length}/2000</span>
                </div>
                <div className="mt-2 space-y-2.5 text-sm leading-6 whitespace-pre-wrap text-slate-700">
                  {result.description}
                </div>
                <div className="mt-3">
                  <CopyButton value={result.description} label="Copy description" />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Search terms</p>
                  <span className="text-[11px] text-slate-400">{result.searchTerms.length}/250</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 break-words text-slate-700">
                  {result.searchTerms || "No extra keywords after removing title words."}
                </p>
                <div className="mt-3">
                  <CopyButton value={result.searchTerms} label="Copy search terms" />
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Enter a product name to build a listing.</p>
          )}
          <Hint>This is a structured draft from your input. Check Amazon style rules for your category before publishing.</Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* SKU Generator                                                       */
/* ------------------------------------------------------------------ */

export function SkuGenerator() {
  const [prefix, setPrefix] = useState("SH");
  const [category, setCategory] = useState("APP");
  const [color, setColor] = useState("BLK");
  const [size, setSize] = useState("M");
  const [separator, setSeparator] = useState("-");
  const [sequenceStart, setSequenceStart] = useState("1");
  const [padding, setPadding] = useState("3");
  const [count, setCount] = useState("10");

  const skus = useMemo(
    () =>
      generateSkus({
        prefix,
        category,
        color,
        size,
        separator,
        sequenceStart: Number(sequenceStart) || 1,
        padding: Number(padding) || 3,
        count: Number(count) || 1,
      }),
    [prefix, category, color, size, separator, sequenceStart, padding, count]
  );

  const csv = ["sku", ...skus].join("\n");
  const downloadHref = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Prefix (brand or shop)" value={prefix} onChange={(event) => setPrefix(event.target.value)} placeholder="SH" />
            <Input label="Category code" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="APP" />
            <Input label="Colour or variant code (optional)" value={color} onChange={(event) => setColor(event.target.value)} placeholder="BLK" />
            <Input label="Size code (optional)" value={size} onChange={(event) => setSize(event.target.value)} placeholder="M" />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Select
              label="Separator"
              value={separator}
              onChange={(event) => setSeparator(event.target.value)}
              options={[
                { value: "-", label: "Dash -" },
                { value: "_", label: "Underscore _" },
                { value: "/", label: "Slash /" },
                { value: ".", label: "Dot ." },
              ]}
            />
            <Input label="Start number" type="number" min={0} value={sequenceStart} onChange={(event) => setSequenceStart(event.target.value)} />
            <Input label="Digits" type="number" min={1} max={8} value={padding} onChange={(event) => setPadding(event.target.value)} />
            <Input label="How many" type="number" min={1} max={500} value={count} onChange={(event) => setCount(event.target.value)} />
          </div>
          <Hint>Letters and numbers only. Spaces and symbols are removed from each part. Up to 500 SKUs at once.</Hint>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="label mb-0">Generated SKUs ({skus.length})</span>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={skus.join("\n")} label="Copy all" />
              <DownloadLink href={downloadHref} filename="skus.csv" label="Download CSV" />
            </div>
          </div>
          <ol className="mt-2 max-h-96 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 font-mono text-[13px] text-slate-800">
            {skus.map((sku) => (
              <li key={sku} className="px-4 py-2">
                {sku}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Shopify CSV Converter                                               */
/* ------------------------------------------------------------------ */

const SHOPIFY_ACCEPT = ".csv,.tsv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function ShopifyCsvConverter() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [table, setTable] = useState<Table | null>(null);
  const [mapping, setMapping] = useState<ShopifyMapping>({});
  const [status, setStatus] = useState<"active" | "draft">("active");
  const [pasted, setPasted] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function loadTable(next: Table, label: string) {
    if (next.headers.length === 0 || next.rows.length === 0) {
      setError("No rows found. Check that the first row has column names.");
      return;
    }
    setTable(next);
    setMapping(autoMapColumns(next.headers));
    setFileName(label);
    setError("");
  }

  async function handleFile(file: File | null | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const next = await readSpreadsheet(file);
      loadTable(next, file.name);
    } catch (caught) {
      setTable(null);
      setError((caught as Error).message || "Could not read this file.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function usePasted() {
    if (!pasted.trim()) {
      setError("Paste CSV or TSV rows first.");
      return;
    }
    loadTable(parseTable(pasted), "Pasted data");
  }

  const csv = useMemo(() => {
    if (!table) return "";
    if ((mapping.title ?? -1) < 0) return "";
    return buildShopifyCsv(table, mapping, { status });
  }, [table, mapping, status]);

  const titleMissing = Boolean(table) && (mapping.title ?? -1) < 0;
  const downloadHref = csv
    ? `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFF${csv}`)}`
    : "";

  return (
    <ToolPanel>
      <div className="space-y-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void handleFile(event.dataTransfer.files?.[0]);
            }}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-6 text-center"
          >
            <p className="text-sm font-medium text-slate-800">Upload a supplier file</p>
            <p className="mt-1 text-[12px] text-slate-500">Excel .xlsx, CSV or TSV. The first row must be column names.</p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="btn-primary mt-3"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {busy ? "Reading…" : "Choose file"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={SHOPIFY_ACCEPT}
              className="hidden"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <p className="mt-2 text-[11px] text-slate-400">Files stay in your browser.</p>
          </div>

          <div>
            <TextArea
              label="Or paste rows from Excel, CSV or a supplier catalog"
              rows={5}
              mono
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={"Product Name,SKU,Price,Stock,Description\nCeramic Mug,NW-MUG-01,14.99,25,Handmade 400 ml mug"}
            />
            <div className="mt-2">
              <button type="button" onClick={usePasted} className="btn-secondary">
                Use pasted data
              </button>
            </div>
          </div>
        </div>

        {error && <ErrorNote message={error} />}

        {table && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm">
              <span className="text-slate-700">
                <span className="font-semibold">{table.rows.length}</span> rows,{" "}
                <span className="font-semibold">{table.headers.length}</span> columns from{" "}
                <span className="font-medium">{fileName}</span>
              </span>
              <CopyButton value={csv} label="Copy CSV" />
            </div>

            {titleMissing && <ErrorNote message="Choose the column that holds the product title." />}

            <div>
              <p className="label">Match your columns to Shopify fields</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SHOPIFY_SOURCE_FIELDS.map((field) => (
                  <Select
                    key={field.key}
                    label={`${field.label}${"required" in field && field.required ? " *" : ""}`}
                    value={String(mapping[field.key as ShopifyFieldKey] ?? -1)}
                    onChange={(event) => {
                      const index = Number(event.target.value);
                      setMapping((current) => ({ ...current, [field.key]: index }));
                    }}
                    options={[
                      { value: "-1", label: "— Not used —" },
                      ...table.headers.map((header, index) => ({
                        value: String(index),
                        label: header || `Column ${index + 1}`,
                      })),
                    ]}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="label">Product status</span>
                <Segmented
                  value={status}
                  onChange={(value) => setStatus(value as "active" | "draft")}
                  options={[
                    { value: "active", label: "Active (published)" },
                    { value: "draft", label: "Draft (hidden)" },
                  ]}
                />
              </div>
              {csv && (
                <DownloadLink href={downloadHref} filename="shopify-products.csv" label="Download Shopify CSV" />
              )}
            </div>

            {csv && (
              <div>
                <span className="label">Shopify CSV preview (first rows)</span>
                <pre className="max-h-64 overflow-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3 font-mono text-[11px] leading-5 whitespace-pre text-slate-700">
                  {csv.split("\n").slice(0, 4).join("\n")}
                </pre>
                <div className="mt-2">
                  <Hint>
                    Upload the file under Shopify admin → Products → Import. Each row becomes one product with a
                    &quot;Default Title&quot; variant. Handles are made from the title, and duplicate titles get -2, -3.
                  </Hint>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ToolPanel>
  );
}
