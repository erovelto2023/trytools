import { HelpCircle } from "lucide-react";
import type { PostFaq } from "@/lib/blog-query";

/** Common questions and answers for readers and search engines. */
export default function FaqSection({ faqs }: { faqs: PostFaq[] }) {
  if (faqs.length === 0) return null;

  return (
    <section aria-labelledby="post-faq" className="mt-10 print:mt-6">
      <h2
        id="post-faq"
        className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
      >
        <HelpCircle className="h-4 w-4 text-brand-500" aria-hidden="true" /> Questions and answers
      </h2>
      <div className="mt-3 space-y-2">
        {faqs.map((faq, index) => (
          <details
            key={index}
            className="group rounded-2xl border border-slate-200 bg-white px-4 py-3 open:bg-slate-50/50"
          >
            <summary className="cursor-pointer list-none text-[13.5px] font-medium text-slate-900 marker:hidden">
              {faq.question}
            </summary>
            <p className="mt-2 text-[13px] leading-6 text-slate-600">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
