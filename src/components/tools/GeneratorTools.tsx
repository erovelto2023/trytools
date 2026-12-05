"use client";

import { useEffect, useState } from "react";
import { Loader2, QrCode as QrIcon } from "lucide-react";
import { DownloadLink, ErrorNote, Input, TextArea, ToolPanel } from "./ui";

export function QrCodeGenerator() {
  const [text, setText] = useState("https://www.trytools.cloud");
  const [size, setSize] = useState(320);
  const [dark, setDark] = useState("#0b1220");
  const [light, setLight] = useState("#ffffff");
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!text.trim()) {
        setDataUrl("");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(text, {
          width: size,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark, light },
        });
        if (!cancelled) setDataUrl(url);
      } catch (caught) {
        if (!cancelled) setError((caught as Error).message || "Could not generate this QR code.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text, size, dark, light]);

  return (
    <ToolPanel>
      <div className="grid gap-6 sm:grid-cols-[1fr_280px]">
        <div>
          <TextArea
            label="Link or text"
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="https://www.trytools.cloud"
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              label="Size (px)"
              type="number"
              min={120}
              max={1000}
              value={size}
              onChange={(event) => setSize(Number(event.target.value) || 320)}
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Foreground</label>
                <input
                  type="color"
                  value={dark}
                  onChange={(event) => setDark(event.target.value)}
                  className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                  aria-label="Foreground color"
                />
              </div>
              <div>
                <label className="label">Background</label>
                <input
                  type="color"
                  value={light}
                  onChange={(event) => setLight(event.target.value)}
                  className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                  aria-label="Background color"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="grid h-56 w-56 place-items-center rounded-xl bg-white p-3 shadow-sm">
            {busy && !dataUrl && <Loader2 className="h-6 w-6 animate-spin text-brand-500" />}
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={dataUrl} alt="Generated QR code" className="h-full w-full object-contain" />
            ) : (
              !busy && <QrIcon className="h-10 w-10 text-slate-300" />
            )}
          </div>
          {dataUrl && (
            <div className="mt-4 w-full">
              <DownloadLink href={dataUrl} filename="trytools-qr-code.png" label="Download PNG" />
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}
