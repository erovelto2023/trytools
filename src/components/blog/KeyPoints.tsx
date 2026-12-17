import { CheckCircle2 } from "lucide-react";

/** Short points from the editor that help readers scan the post fast. */
export default function KeyPoints({ points }: { points: string[] }) {
  if (points.length === 0) return null;

  return (
    <section
      aria-labelledby="post-key-points"
      className="mb-8 rounded-2xl border border-brand-200 bg-brand-50/60 p-5"
    >
      <h2
        id="post-key-points"
        className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase"
      >
        Key points
      </h2>
      <ul className="mt-3 space-y-2">
        {points.map((point, index) => (
          <li key={index} className="flex items-start gap-2 text-[13.5px] leading-6 text-slate-700">
            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
