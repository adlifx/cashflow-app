import Link from "next/link";
import { ChevronDown, Copy, Info, Save, Target } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { saveBudgets, copyPreviousBudget } from "../budget-actions";
import SubmitButton from "../ui/submit-button";
import MonthNav from "../ui/month-nav";
import { Bar, Empty, PageHeader } from "../ui/kit";
import { CATEGORIES, CATEGORY_EMOJI } from "@/lib/categories";
import { budgetStatus, formatRM } from "@/lib/finance/calc";
import { klNow, ymd } from "@/lib/kl";

export const dynamic = "force-dynamic";
const shift = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const cents = (n: unknown) => Math.round(Number(n) * 100);

export default async function Budgets({ searchParams }: { searchParams: Promise<{ m?: string; err?: string; ok?: string }> }) {
  const sp = await searchParams;
  const m = sp.m && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : ymd(klNow()).slice(0, 7);
  const sb = await supabaseServer();
  const [{ data: buds }, { data: exp }, { data: prof }] = await Promise.all([
    sb.from("budgets").select("category, amount").eq("period", `${m}-01`),
    sb.from("expenses").select("category, amount, is_essential").gte("spent_at", `${m}-01T00:00:00+08:00`).lt("spent_at", `${shift(m, 1)}-01T00:00:00+08:00`),
    sb.from("profiles").select("warn_threshold_pct, expected_salary, savings_target").single(),
  ]);
  const warn = Number(prof?.warn_threshold_pct ?? 75);
  const budget = (k: string) => (buds ?? []).find((b) => b.category === k);
  const spent = (k: string, nonEss = false) => (exp ?? []).filter((e) => e.category === k && (!nonEss || !e.is_essential)).reduce((s, e) => s + cents(e.amount), 0) / 100;
  const totalBudget = (buds ?? []).reduce((s, b) => s + cents(b.amount), 0) / 100;
  const totalSpent = (exp ?? []).reduce((s, e) => s + cents(e.amount), 0) / 100;
  const totalPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const salary = Number(prof?.expected_salary ?? 0);
  const label = new Date(`${m}-01T00:00:00`).toLocaleDateString("en-MY", { month: "long", year: "numeric" });
  const overCount = CATEGORIES.filter(([k]) => { const b = budget(k); return b && spent(k) > Number(b.amount); }).length;

  return (
    <>
      <PageHeader
        eyebrow="Plan ahead"
        title="Budgets"
        subtitle="Give every category a ceiling. Unused budget stays unused — it never becomes extra spending money."
        actions={<MonthNav base="/budgets" month={m} label={label} />}
      />

      {totalBudget > 0 ? (
        <section className="card card-pad mb-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Whole month</p>
              <p className="mt-1 text-2xl font-extrabold tabular">{formatRM(totalSpent)} <span className="text-base font-semibold text-muted">of {formatRM(totalBudget)}</span></p>
            </div>
            <div className="flex items-center gap-2">
              {overCount > 0 && <span className="badge badge-bad">{overCount} over budget</span>}
              <span className={`text-sm font-bold tabular ${totalPct > 100 ? "text-danger" : totalPct >= warn ? "text-accent" : "text-primary"}`}>{Math.round(totalPct)}%</span>
            </div>
          </div>
          <Bar pct={totalPct} tone={totalPct > 100 ? "danger" : totalPct >= warn ? "accent" : "primary"} className="mt-3 h-2.5" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>{totalPct > 100 ? `${formatRM(totalSpent - totalBudget)} over the plan` : `${formatRM(totalBudget - totalSpent)} left to spend`}</span>
            <span>{salary > 0 ? `Expected salary ${formatRM(salary)}` : "Add your salary in Settings for better context"}</span>
          </div>
        </section>
      ) : (
        <div className="card mb-4">
          <Empty icon={<Target className="h-5 w-5" />} title={`No budgets for ${label}`}>
            Set an amount next to a category below, or copy last month’s plan.
          </Empty>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <form action={copyPreviousBudget}>
          <input type="hidden" name="month" value={m} />
          <SubmitButton className="btn btn-ghost btn-sm" pendingText="Copying…"><Copy className="h-3.5 w-3.5" /> Copy last month’s budget</SubmitButton>
        </form>
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-muted hover:text-ink">
            <Info className="h-3.5 w-3.5" /> How warnings work <ChevronDown className="h-3 w-3 transition group-open:rotate-180" />
          </summary>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
            A category turns amber once it reaches {warn}% of its budget and red when it goes over. Change the threshold in Settings.
          </p>
        </details>
      </div>

      <form action={saveBudgets}>
        <input type="hidden" name="month" value={m} />
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line/70">
            {CATEGORIES.map(([k, name]) => {
              const b = budget(k), amount = b ? Number(b.amount) : 0, s = spent(k);
              const st = b ? budgetStatus(amount, s, warn) : "normal";
              const pct = amount > 0 ? (s / amount) * 100 : 0;
              const ne = spent(k, true);
              return (
                <li key={k} className="p-4 transition-colors hover:bg-surface2/40">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface2 text-lg">{CATEGORY_EMOJI[k] ?? "✨"}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{name}</p>
                      <p className="truncate text-xs text-muted">
                        {b ? `Spent ${formatRM(s)}${s > amount ? ` · over by ${formatRM(s - amount)}` : ` · ${formatRM(amount - s)} left`}` : s > 0 ? `Spent ${formatRM(s)} with no budget` : "No budget set"}
                      </p>
                    </div>
                    <div className="w-24 shrink-0 sm:w-32">
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-[11px] font-bold text-muted">RM</span>
                        <input name={`b_${k}`} type="number" step="0.01" min="0" defaultValue={b ? amount : ""} placeholder="—" aria-label={`Budget for ${name}`} className="input !py-2 !pl-8 !pr-2 text-right text-sm font-semibold tabular" />
                      </div>
                    </div>
                  </div>
                  {b && (
                    <div className="mt-3 pl-[3.25rem]">
                      <Bar pct={pct} tone={st === "over" ? "danger" : st === "warning" ? "accent" : "primary"} />
                      <div className="mt-1.5 flex items-center justify-between text-[11px]">
                        <span className="text-muted">{Math.round(pct)}% used</span>
                        {st === "over" ? <span className="font-bold text-danger">Over budget{ne > 0 ? ` · ${formatRM(ne)} non-essential` : ""}</span>
                          : st === "warning" ? <span className="font-bold text-accent">Getting close</span>
                            : <span className="font-bold text-primary">On track</span>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-muted">Blank means no budget for that category.</p>
          <SubmitButton className="btn btn-primary" pendingText="Saving budgets…"><Save className="h-4 w-4" /> Save budgets</SubmitButton>
        </div>
      </form>
      <p className="mt-3 text-center text-[11px] text-muted">
        Want to see how this month is going? <Link href="/reports" className="font-semibold text-primary hover:underline">Open the report</Link>.
      </p>
    </>
  );
}
