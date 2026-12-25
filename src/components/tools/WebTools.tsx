"use client";

import { useMemo, useState } from "react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  Stat,
  TextArea,
  ToolPanel,
} from "./ui";
import {
  formatHsl,
  formatHtml,
  formatRgb,
  generateMetaTags,
  generateRobotsTxt,
  generateSitemapXml,
  hexToRgb,
  isHttpUrl,
  minifyCss,
  minifyJs,
  normalizeHex,
  readableTextColor,
  rgbToHsl,
  type MetaInput,
  type RobotsMode,
} from "@/lib/dev-tools";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(1)} KB`;
}

function MinifiedPanel({
  label,
  placeholder,
  minify,
  hint,
}: {
  label: string;
  placeholder: string;
  minify: (source: string) => string;
  hint: string;
}) {
  const [input, setInput] = useState("");
  const output = useMemo(() => minify(input), [input, minify]);
  const before = useMemo(() => byteLength(input), [input]);
  const after = useMemo(() => byteLength(output), [output]);
  const saved = before > 0 ? Math.max(0, Math.round(((before - after) / before) * 100)) : 0;

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Input" value={formatBytes(before)} />
        <Stat label="Output" value={formatBytes(after)} />
        <Stat label="Smaller" value={`${saved}%`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label={label}
          rows={14}
          mono
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={placeholder}
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Minified output</span>
            <CopyButton value={output} />
          </div>
          <TextArea rows={14} mono readOnly value={output} placeholder="Minified code appears here" />
        </div>
      </div>

      <div className="mt-4">
        <Hint>{hint}</Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* HTML Formatter                                                      */
/* ------------------------------------------------------------------ */

export function HtmlFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState("2");
  const output = useMemo(() => formatHtml(input, Number(indent)), [input, indent]);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-36">
          <Select
            label="Indent"
            value={indent}
            onChange={(event) => setIndent(event.target.value)}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
            ]}
          />
        </div>
        <CopyButton value={output} label="Copy formatted HTML" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label="HTML input"
          rows={14}
          mono
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={'<div><h1>Hello</h1><p>Welcome to <strong>TryTools</strong>.</p></div>'}
        />
        <TextArea
          label="Formatted HTML"
          rows={14}
          mono
          readOnly
          value={output}
          placeholder="Formatted HTML appears here"
        />
      </div>

      <div className="mt-4">
        <Hint>
          Tags are indented, attributes are tidied and the contents of script, style, pre and
          textarea stay as written. Check the result before you publish it.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* CSS Minifier                                                        */
/* ------------------------------------------------------------------ */

export function CssMinifier() {
  return (
    <MinifiedPanel
      label="CSS input"
      placeholder={".card {\n  padding: 16px;\n  color: #1e293b;\n  border-radius: 12px;\n}"}
      minify={minifyCss}
      hint="Comments are removed and extra spaces are dropped. Spaces inside text values and the spaces in calc() are kept. Check the result before you publish it."
    />
  );
}

/* ------------------------------------------------------------------ */
/* JavaScript Minifier                                                 */
/* ------------------------------------------------------------------ */

export function JavaScriptMinifier() {
  return (
    <MinifiedPanel
      label="JavaScript input"
      placeholder={
        '// greet the user\nfunction greet(name) {\n  const message = "Hello, " + name;\n  console.log(message);\n}'
      }
      minify={minifyJs}
      hint="Comments and extra spaces are removed. Line breaks stay where they affect how the code runs. This is not a renaming minifier, and it does not change the logic of your code. Test the output before you publish it."
    />
  );
}

/* ------------------------------------------------------------------ */
/* HTML Color Picker                                                   */
/* ------------------------------------------------------------------ */

export function HtmlColorPicker() {
  const [raw, setRaw] = useState("#4f46e5");
  const normalized = normalizeHex(raw);
  const hex = normalized ?? "#4f46e5";
  const rgb = hexToRgb(hex) ?? { r: 79, g: 70, b: 229 };
  const hsl = rgbToHsl(rgb);
  const textColor = readableTextColor(hex);
  const invalid = raw.trim() !== "" && !normalized;

  const values = [
    { label: "HEX", value: hex.toUpperCase() },
    { label: "RGB", value: formatRgb(rgb) },
    { label: "HSL", value: formatHsl(hsl) },
  ];

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <div className="space-y-3">
          <label className="label">Pick a color</label>
          <input
            type="color"
            value={hex}
            onChange={(event) => setRaw(event.target.value)}
            className="h-36 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
            aria-label="Color picker"
          />
          <div
            className="flex h-16 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold"
            style={{ backgroundColor: hex, color: textColor }}
          >
            Aa — sample text
          </div>
        </div>

        <div className="grid content-start gap-4">
          <Input
            label="HEX code"
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            placeholder="#4f46e5"
            className="font-mono uppercase"
          />
          {invalid && <ErrorNote message="Enter a 3 or 6 digit hex code, such as #4f46e5." />}

          <div className="grid gap-3 sm:grid-cols-3">
            {values.map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-[13px] break-all text-slate-800">{item.value}</p>
                <div className="mt-2">
                  <CopyButton value={item.value} label="Copy" />
                </div>
              </div>
            ))}
          </div>

          <Hint>
            Use the picker or type a hex code. The HEX, RGB and HSL values update at once so you
            can copy them into your HTML or CSS.
          </Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Meta Tag Generator                                                  */
/* ------------------------------------------------------------------ */

const META_TYPES = [
  { value: "website", label: "Website" },
  { value: "article", label: "Article" },
  { value: "product", label: "Product" },
  { value: "profile", label: "Profile" },
];

const TWITTER_CARDS = [
  { value: "summary_large_image", label: "Large image" },
  { value: "summary", label: "Small image" },
];

const META_ROBOTS = [
  { value: "index, follow", label: "Index and follow" },
  { value: "noindex, nofollow", label: "Do not index" },
  { value: "index, nofollow", label: "Index, no follow" },
  { value: "", label: "No robots tag" },
];

function lengthTone(length: number, max: number): string {
  if (length === 0) return "text-slate-400";
  return length <= max ? "text-emerald-600" : "text-amber-600";
}

export function MetaTagGenerator() {
  const [title, setTitle] = useState("TryTools — Free Online Tools");
  const [description, setDescription] = useState(
    "Fast, free browser tools for text, images, calculations and more. Nothing you paste leaves your device."
  );
  const [keywords, setKeywords] = useState("online tools, free tools, browser tools");
  const [author, setAuthor] = useState("");
  const [url, setUrl] = useState("https://trytools.cloud");
  const [image, setImage] = useState("https://trytools.cloud/og-image.png");
  const [siteName, setSiteName] = useState("TryTools");
  const [type, setType] = useState("website");
  const [twitterCard, setTwitterCard] = useState("summary_large_image");
  const [robots, setRobots] = useState("index, follow");

  const output = useMemo(
    () =>
      generateMetaTags({
        title,
        description,
        keywords,
        author,
        url,
        image,
        siteName,
        type: type as MetaInput["type"],
        twitterCard: twitterCard as MetaInput["twitterCard"],
        robots,
      }),
    [title, description, keywords, author, url, image, siteName, type, twitterCard, robots]
  );

  const titleLength = title.trim().length;
  const descriptionLength = description.trim().length;

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <Input
              label="Page title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="My page title"
            />
            <p className={`mt-1 text-[11px] ${lengthTone(titleLength, 60)}`}>
              {titleLength}/60 characters — aim for 60 or fewer.
            </p>
          </div>

          <div>
            <TextArea
              label="Description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="A short summary of the page for search results."
            />
            <p className={`mt-1 text-[11px] ${lengthTone(descriptionLength, 160)}`}>
              {descriptionLength}/160 characters — aim for 160 or fewer.
            </p>
          </div>

          <Input
            label="Keywords (comma separated)"
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            placeholder="online tools, free tools"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Author (optional)"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="e.g. Sam Lee"
            />
            <Input
              label="Site name (optional)"
              value={siteName}
              onChange={(event) => setSiteName(event.target.value)}
              placeholder="e.g. TryTools"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Page URL (optional)"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/page"
            />
            <Input
              label="Share image URL (optional)"
              value={image}
              onChange={(event) => setImage(event.target.value)}
              placeholder="https://example.com/image.png"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Page type"
              value={type}
              onChange={(event) => setType(event.target.value)}
              options={META_TYPES}
            />
            <Select
              label="Social card"
              value={twitterCard}
              onChange={(event) => setTwitterCard(event.target.value)}
              options={TWITTER_CARDS}
            />
            <Select
              label="Search robots"
              value={robots}
              onChange={(event) => setRobots(event.target.value)}
              options={META_ROBOTS}
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Meta tags</span>
            <CopyButton value={output} label="Copy meta tags" />
          </div>
          <TextArea rows={20} mono readOnly value={output} placeholder="Meta tags appear here" />
          <div className="mt-3">
            <Hint>
              Paste these tags inside the &lt;head&gt; of your page. They add the title, description,
              canonical link, Open Graph tags for social shares and social card tags.
            </Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Robots.txt Generator                                                */
/* ------------------------------------------------------------------ */

export function RobotsTxtGenerator() {
  const [mode, setMode] = useState<RobotsMode>("allow");
  const [allow, setAllow] = useState("");
  const [disallow, setDisallow] = useState("/admin\n/cart\n/checkout");
  const [sitemap, setSitemap] = useState("");
  const [crawlDelay, setCrawlDelay] = useState("");

  const output = useMemo(
    () => generateRobotsTxt({ mode, allow, disallow, sitemap, crawlDelay }),
    [mode, allow, disallow, sitemap, crawlDelay]
  );
  const sitemapInvalid = sitemap.trim() !== "" && !isHttpUrl(sitemap);

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <span className="label">Crawler access</span>
            <Segmented
              value={mode}
              onChange={(value) => setMode(value as RobotsMode)}
              options={[
                { value: "allow", label: "Allow all" },
                { value: "disallow", label: "Block all" },
                { value: "custom", label: "Custom paths" },
              ]}
            />
          </div>

          {mode === "custom" && (
            <>
              <TextArea
                label="Allowed paths (one per line)"
                rows={4}
                mono
                value={allow}
                onChange={(event) => setAllow(event.target.value)}
                placeholder={"/\n/blog"}
              />
              <TextArea
                label="Blocked paths (one per line)"
                rows={4}
                mono
                value={disallow}
                onChange={(event) => setDisallow(event.target.value)}
                placeholder={"/admin\n/cart"}
              />
            </>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Sitemap URL (optional)"
              value={sitemap}
              onChange={(event) => setSitemap(event.target.value)}
              placeholder="https://example.com/sitemap.xml"
            />
            <Input
              label="Crawl delay in seconds (optional)"
              type="number"
              min={0}
              step={0.5}
              value={crawlDelay}
              onChange={(event) => setCrawlDelay(event.target.value)}
              placeholder="e.g. 1"
            />
          </div>

          {sitemapInvalid && <ErrorNote message="The sitemap URL must start with http:// or https://." />}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">robots.txt</span>
            <CopyButton value={output} label="Copy robots.txt" />
          </div>
          <TextArea rows={14} mono readOnly value={output} />
          <div className="mt-3">
            <Hint>Save this text as robots.txt in the top folder of your website. Search crawlers read it first.</Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Sitemap Generator                                                   */
/* ------------------------------------------------------------------ */

const CHANGEFREQS = [
  { value: "", label: "No changefreq" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "always", label: "Always" },
  { value: "hourly", label: "Hourly" },
  { value: "never", label: "Never" },
];

const PRIORITIES = [
  { value: "", label: "No priority" },
  { value: "1.0", label: "1.0 — most important" },
  { value: "0.8", label: "0.8 — high" },
  { value: "0.5", label: "0.5 — medium" },
  { value: "0.3", label: "0.3 — low" },
  { value: "0.0", label: "0.0 — not important" },
];

export function SitemapGenerator() {
  const [urls, setUrls] = useState("");
  const [lastmod, setLastmod] = useState("");
  const [changefreq, setChangefreq] = useState("");
  const [priority, setPriority] = useState("");

  const result = useMemo(
    () => generateSitemapXml({ urls, lastmod, changefreq, priority }),
    [urls, lastmod, changefreq, priority]
  );
  const size = result.xml ? byteLength(result.xml) : 0;

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <TextArea
            label="Page URLs (one per line)"
            rows={10}
            mono
            value={urls}
            onChange={(event) => setUrls(event.target.value)}
            placeholder={"https://example.com/\nhttps://example.com/about\nhttps://example.com/blog"}
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Last modified (optional)"
              type="date"
              value={lastmod}
              onChange={(event) => setLastmod(event.target.value)}
            />
            <Select
              label="Change frequency"
              value={changefreq}
              onChange={(event) => setChangefreq(event.target.value)}
              options={CHANGEFREQS}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              options={PRIORITIES}
            />
          </div>

          {result.invalid.length > 0 && (
            <ErrorNote
              message={`Skipped ${result.invalid.length} line${result.invalid.length === 1 ? "" : "s"} that ${
                result.invalid.length === 1 ? "is" : "are"
              } not a full http(s) URL: ${result.invalid.slice(0, 3).join(", ")}${
                result.invalid.length > 3 ? "…" : ""
              }`}
            />
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">sitemap.xml</span>
            <CopyButton value={result.xml} label="Copy XML" />
          </div>
          <TextArea rows={16} mono readOnly value={result.xml} placeholder="Your XML sitemap appears here" />

          <div className="mt-3 grid grid-cols-2 gap-3">
            <Stat label="Pages" value={result.count} />
            <Stat label="Size" value={formatBytes(size)} />
          </div>

          <div className="mt-3">
            <Hint>
              Save this text as sitemap.xml in the top folder of your site, then add its address to
              robots.txt. Search engines use it to find your pages.
            </Hint>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}
