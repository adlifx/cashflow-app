import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import MonthNav from "../ui/month-nav";
import { Empty, PageHeader } from "../ui/kit";
import { formatRM } from "@/lib/finance/calc";
import { dueIn } from "@/lib/dates";
import { daysInMonth } from "@/lib/finance/report";
import { klNow, klYmd, ymd } from "@/lib/kl";

export const dynamic = "force-dynamic";
type Item = { kind: "payday" | "income" | "expense" | "commitment" | "debt" | "savings"; label: string; amount: number };
const dot: Record<Item["kind"], string> = { payday: "bg-primary", income: "bg-info", expense: "bg-danger", commitment: "bg-accent", debt: "bg-[#f97316]", savings: "bg-[#8b5cf6]" };
const tint: Record<Item["kind"], string> = {
  payday: "bg-primary-soft text-primary-strong dark:text-primary",
  income: "bg-info-soft text-info",
  expense: "bg-danger-soft text-danger",
  commitment: "bg-accent-soft text-accent",
  debt: "bg-[#fff1e6] text-[#c2410c] dark:bg-[#3b2415] dark:text-[#fb923c]",
  savings: "bg-[#f3edff] text-[#7c3aed] dark:bg-[#2c2140] dark:text-[#c4b5fd]",
};
const KIND: Record<Item["kind"], string> = { payday: "Payday", income: "Income", expense: "Expense", commitment: "Bill due", debt: "Debt payment due", savings: "Savings" };

export default async function Calendar({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const sp = await searchParams;
  const todayStr = ymd(klNow()), cur = todayStr.slice(0, 7);
  const m = sp.m && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : cur;
  const next = (() => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })();
  const sb = await supabaseServer();
  const [{ data: prof }, { data: inc }, { data: exp }, { data: occ }, { data: debts }, { data: cons }] = await Promise.all([
    sb.from("profiles").select("salary_day, expected_salary").single(),
    sb.from("income").select("income_date, source, amount, status").gte("income_date", `${m}-01`).lt("income_date", `${next}-01`),
    sb.from("expenses").select("spent_at, description, amount").gte("spent_at", `${m}-01T00:00:00+08:00`).lt("spent_at", `${next}-01T00:00:00+08:00`),
    sb.from("commitment_occurrences").select("due_date, amount, status, commitments(name)").gte("due_date", `${m}-01`).lt("due_date", `${next}-01`),
    sb.from("debts").select("name, due_day, min_payment, current_balance"),
    sb.from("savings_contributions").select("contributed_on, amount, savings_goals(name)").gte("contributed_on", `${m}-01`).lt("contributed_on", `${next}-01`),
  ]);
  const map: Record<string, Item[]> = {};
  const add = (d: string, it: Item) => { if (d.startsWith(m)) (map[d] ??= []).push(it); };
  const [y, mo] = m.split("-").map(Number);
  add(ymd(dueIn(y, mo - 1, prof?.salary_day ?? 25)), { kind: "payday", label: "Expected salary day", amount: Number(prof?.expected_salary ?? 0) });
  (inc ?? []).forEach((i) => add(String(i.income_date), { kind: "income", label: `${i.source}${i.status === "expected" ? " (expected)" : ""}`, amount: Number(i.amount) }));
  (exp ?? []).forEach((e) => add(klYmd(e.spent_at), { kind: "expense", label: e.description, amount: Number(e.amount) }));
  (occ ?? []).forEach((o) => add(String(o.due_date), { kind: "commitment", label: `${(o.commitments as unknown as { name?: string } | null)?.name ?? "Commitment"}${o.status === "paid" ? " (paid)" : ""}`, amount: Number(o.amount) }));
  (debts ?? []).filter((d) => d.due_day && Number(d.current_balance) > 0).forEach((d) => add(ymd(dueIn(y, mo - 1, d.due_day)), { kind: "debt", label: d.name, amount: Number(d.min_payment) }));
  (cons ?? []).forEach((c) => add(String(c.contributed_on), { kind: "savings", label: (c.savings_goals as unknown as { name?: string } | null)?.name ?? "Savings goal", amount: Number(c.amount) }));
  const offset = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth(m) }, (_, k) => k + 1)];
  const sel = sp.d && sp.d.startsWith(m) ? sp.d : todayStr.startsWith(m) ? todayStr : null;
  const label = new Date(`${m}-01T00:00:00`).toLocaleDateString("en-MY", { month: "long", year: "numeric" });
  const monthExpense = Object.values(map).flat().filter((i) => i.kind === "expense").reduce((s, i) => s + Math.round(i.amount * 100), 0) / 100;
  const monthIncome = Object.values(map).flat().filter((i) => i.kind === "income").reduce((s, i) => s + Math.round(i.amount * 100), 0) / 100;
  const selected = sel ? map[sel] ?? [] : [];

  return (
    <>
      <PageHeader
        eyebrow="Look ahead"
        title="Calendar"
        subtitle={`Every bill, payment, payday and purchase in ${label}. Tap a day to see the details.`}
        actions={<MonthNav base="/calendar" month={m} label={label} />}
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="badge badge-neutral">{formatRM(monthExpense)} spent</span>
        <span className="badge badge-ok">{formatRM(monthIncome)} income</span>
        <div className="ml-auto hidden flex-wrap gap-3 text-[11px] font-semibold text-muted sm:flex">
          {(Object.keys(dot) as Item["kind"][]).map((k) => (
            <span key={k} className="flex items-center gap-1.5"><i className={`inline-block h-2 w-2 rounded-full ${dot[k]}`} />{KIND[k]}</span>
          ))}
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line/80 bg-surface2/50 text-center text-[10px] font-bold uppercase tracking-wide text-muted">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-2">{d.slice(0, 1)}<span className="hidden sm:inline">{d.slice(1)}</span></div>)}
        </div>
        <div className="grid grid-cols-7 gap-px bg-line/60">
          {cells.map((d, i) => {
            if (d === null) return <div key={`e${i}`} className="min-h-[4.5rem] bg-surface sm:min-h-24" />;
            const ds = `${m}-${String(d).padStart(2, "0")}`, items = map[ds] ?? [];
            const isToday = ds === todayStr, isSel = ds === sel;
            return (
              <Link
                key={ds}
                href={`/calendar?m=${m}&d=${ds}`}
                scroll={false}
                className={`group relative flex min-h-[4.5rem] flex-col gap-1 bg-surface p-1.5 transition-colors sm:min-h-24 sm:p-2 ${
                  isSel ? "bg-primary-soft dark:bg-primary/10" : "hover:bg-surface2"
                }`}
              >
                <span className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${isToday ? "bg-primary text-white" : isSel ? "text-primary-strong dark:text-primary" : "text-ink"}`}>
                  {d}
                </span>
                <span className="flex flex-wrap gap-0.5">
                  {items.slice(0, 3).map((it, k) => <i key={k} className={`inline-block h-1.5 w-1.5 rounded-full ${dot[it.kind]}`} />)}
                  {items.length > 3 && <span className="text-[9px] font-bold text-muted">+{items.length - 3}</span>}
                </span>
                <span className="mt-auto hidden flex-col gap-0.5 sm:flex">
                  {items.slice(0, 2).map((it, k) => (
                    <span key={k} className="truncate text-[10px] leading-tight text-muted">{it.label}</span>
                  ))}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card mt-4">
        <div className="flex items-center justify-between gap-2 border-b border-line/80 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold">
              {sel ? new Date(`${sel}T00:00:00`).toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long" }) : "Pick a day"}
            </h2>
            {sel && selected.length > 0 && <p className="text-xs text-muted">{selected.length} item{selected.length === 1 ? "" : "s"} · {formatRM(selected.reduce((s, i) => s + Math.round(i.amount * 100), 0) / 100)}</p>}
          </div>
          {sel === todayStr && <span className="badge badge-ok">Today</span>}
        </div>
        {!sel || selected.length === 0 ? (
          <Empty icon={<CalendarDays className="h-5 w-5" />} title={sel ? "Nothing on this day" : "No day selected"}>
            {sel ? "No purchases, bills or income recorded for this date." : "Tap any date to see what happened and what’s due."}
          </Empty>
        ) : (
          <ul className="divide-y divide-line/70">
            {selected.map((it, k) => (
              <li key={k} className="flex items-center gap-3 px-5 py-3.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tint[it.kind]}`}><i className={`h-2 w-2 rounded-full ${dot[it.kind]}`} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{it.label}</p>
                  <p className="text-xs text-muted">{KIND[it.kind]}</p>
                </div>
                <span className="text-sm font-bold tabular">{formatRM(it.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-semibold text-muted sm:hidden">
        {(Object.keys(dot) as Item["kind"][]).map((k) => (
          <span key={k} className="flex items-center gap-1.5"><i className={`inline-block h-2 w-2 rounded-full ${dot[k]}`} />{KIND[k]}</span>
        ))}
      </div>
    </>
  );
}
