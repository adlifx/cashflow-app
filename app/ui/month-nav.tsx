import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const shiftMonthKey = (m: string, n: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function MonthNav({
  base,
  month,
  label,
  extra,
}: {
  base: string;
  month: string;
  label: string;
  extra?: Record<string, string>;
}) {
  const href = (m: string) => {
    const params = new URLSearchParams({ ...extra, m });
    return `${base}?${params.toString()}`;
  };
  return (
    <div className="flex items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-sm">
      <Link href={href(shiftMonthKey(month, -1))} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface2 hover:text-ink">
        <ChevronLeft className="h-4 w-4" />
      </Link>
      <span className="min-w-[8.5rem] px-1 text-center text-xs font-bold">{label}</span>
      <Link href={href(shiftMonthKey(month, 1))} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface2 hover:text-ink">
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
