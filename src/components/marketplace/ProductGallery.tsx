"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";

export default function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const list = images.filter(Boolean);
  const [active, setActive] = useState(0);
  const current = list[Math.min(active, Math.max(0, list.length - 1))];

  return (
    <div>
      <div className="mkt-card relative aspect-[4/3] overflow-hidden">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current} alt={title} className="h-full w-full object-cover" />
        ) : (
          <div className="mkt-hero grid h-full w-full place-items-center">
            <div className="px-6 text-center text-white/80">
              <ImageOff className="mx-auto mb-2 h-6 w-6" />
              <p className="mkt-heading text-lg font-semibold">{title}</p>
            </div>
          </div>
        )}
      </div>
      {list.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
          {list.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1}`}
              aria-pressed={index === active}
              className={`overflow-hidden rounded-xl border-2 transition ${index === active ? "border-[#5cc8ff]" : "border-transparent opacity-75 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
