import { notFound } from "next/navigation";
import BizBoxEditor, { type EditorFields } from "@/components/admin/bizbox/BizBoxEditor";
import { getBizBoxOverride, getBizBoxSettings, getMergedBizBox } from "@/lib/bizbox/db";
import { formatDayKey, getBaseDay, isUnlocked, unlockDateFor } from "@/lib/bizbox/release";

export const dynamic = "force-dynamic";

export default async function AdminBizBoxEditPage({ params }: { params: Promise<{ day: string }> }) {
  const { day: dayParam } = await params;
  const day = Number(dayParam);
  const settings = await getBizBoxSettings();
  const base = getBaseDay(day, settings.calendar);
  if (!base) notFound();

  const now = new Date();
  const [box, override] = await Promise.all([
    getMergedBizBox(day, settings.calendar),
    getBizBoxOverride(day, settings.calendar),
  ]);
  if (!box) notFound();

  const fields: EditorFields = {
    title: box.title,
    whoPays: box.whoPays,
    pricing: box.pricing,
    tool: box.tool,
    videoUrl: box.videoUrl,
    overview: box.overview,
    videoGuide: box.videoGuide,
    playbook: box.playbook,
    steps: box.steps,
    articles: box.articles,
    scripts: box.scripts,
  };

  return (
    <BizBoxEditor
      day={day}
      slug={base.slug}
      unlockLabel={formatDayKey(unlockDateFor(day, settings))}
      open={isUnlocked(day, settings, now)}
      edited={Object.keys(override).length > 0}
      initialFields={fields}
      initialFiles={box.files}
    />
  );
}
