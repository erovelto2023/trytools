import BizBoxAdmin, { type AdminDayRow } from "@/components/admin/bizbox/BizBoxAdmin";
import { getBizBoxFileCounts, getBizBoxOverrides, getBizBoxSettings } from "@/lib/bizbox/db";
import { calendarDays, formatDayKey, isUnlocked, unlockDateFor } from "@/lib/bizbox/release";

export const dynamic = "force-dynamic";

export default async function AdminBizBoxPage() {
  const now = new Date();
  const settings = await getBizBoxSettings();
  const [overrides, fileCounts] = await Promise.all([
    getBizBoxOverrides(settings.calendar),
    getBizBoxFileCounts(settings.calendar),
  ]);

  const days: AdminDayRow[] = calendarDays(settings.calendar).map((item) => ({
    day: item.day,
    date: item.date,
    unlockDate: formatDayKey(unlockDateFor(item.day, settings)),
    title: item.title,
    theme: item.theme,
    category: item.category ?? "",
    open: isUnlocked(item.day, settings, now),
    edited: Object.keys(overrides[item.day] ?? {}).length > 0,
    files: fileCounts[item.day] ?? 0,
  }));

  return (
    <BizBoxAdmin
      days={days}
      settings={{ startDate: settings.startDate, minPlan: settings.minPlan, calendar: settings.calendar }}
      openCount={days.filter((item) => item.open).length}
    />
  );
}
