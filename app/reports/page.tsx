import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CalendarDays, CreditCard, Download, FileText, Lightbulb, PiggyBank, ReceiptText, Target, TrendingUp, Wallet } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import Charts from "../charts";
import PrintButton from "../print-button";
import MonthNav from "../ui/month-nav";
import { Bar, Empty, PageHeader, Stat } from "../ui/kit";
import { CATEGORIES, CATEGORY_EMOJI } from "@/lib/categories";
import { formatRM } from "@/lib/finance/calc";
import { buildReport, daysInMonth, shiftMonth } from "@/lib/finance/report";
import { klNow, klYmd, ymd } from "@/lib/kl";
import { fetchAll } from "@/lib/supabase/fetch-all";

export const dynamic = "force-dynamic";
const name = (k: string) => CATEGORIES.find((c) => c[0] === k)?.[1] ?? k;
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-MY", { month: "short", year: "numeric" });

export default async function Reports({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const cur = ymd(klNow()).slice(0, 7);
  const m = sp.m && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m) ? sp.m : cur;
  const start = shiftMonth(m, -5), end = shiftMonth(m, 1);
  const sb = await supabaseServer();
  const [{ data: exp }, { data: inc }, { data: reps }, { data: adjs }, { data: debts }, { data: cons }, { data: buds }, { data: prof }] = await Promise.all([
    fetchAll((a, b) => sb.from("expenses").select("amount, spent_at, category, is_essential, is_recurring, debt_id, commitment_occurrence_id").gte("spent_at", `${start}-01T00:00:00+08:00`).lt("spent_at", `${end}-01T00:00:00+08:00`).order("id").range(a, b)).then((data) => ({ data })),
    fetchAll((a, b) => sb.from("income").select("amount, income_date").eq("status", "received").gte("income_date", `${start}-01`).lt("income_date", `${end}-01`).order("id").range(a, b)).then((data) => ({ data })),
    fetchAll((a, b) => sb.from("debt_repayments").select("amount, paid_on").order("id").range(a, b)).then((data) => ({ data })),
    fetchAll((a, b) => sb.from("debt_adjustments").select("old_balance, new_balance, created_at").order("id").range(a, b)).then((data) => ({ data })),
    sb.from("debts").select("current_balance, created_at"),
    fetchAll((a, b) => sb.from("savings_contributions").select("amount, contributed_on").order("id").range(a, b)).then((data) => ({ data })),
    sb.from("budgets").select("category, amount").eq("period", `${m}-01`),
    sb.from("profiles").select("savings_target, expected_salary").single(),
  ]);
  const r = buildReport({ month: m, divisorDays: m === cur ? klNow().getDate() : daysInMonth(m),
    expenses: (exp ?? []).map((e) => ({ day: klYmd(e.spent_at), amount: Number(e.amount), category: e.category, essential: !!e.is_essential, fixed: !!(e.is_recurring || e.debt_id || e.commitment_occurrence_id) })),
    income: (inc ?? []).map((i) => ({ date: String(i.income_date), amount: Number(i.amount) })),
    repayments: (reps ?? []).map((x) => ({ date: String(x.paid_on), amount: Number(x.amount) })),
    contributions: (cons ?? []).map((x) => ({ date: String(x.contributed_on), amount: Number(x.amount) })),
    budgets: (buds ?? []).map((b) => ({ category: b.category, amount: Number(b.amount) })),
    debts: (debts ?? []).map((d) => ({ balance: Number(d.current_balance), created: String(d.created_at).slice(0, 10) })),
    debtAdjustments: (adjs ?? []).map((a) => ({ date: String(a.created_at).slice(0, 10), delta: Number(a.new_balance) - Number(a.old_balance) })) });
  const over = r.budgetPerf.filter((b) => b.spent > b.budget);
  const salary = Number(prof?.expected_salary ?? 0), target = Number(prof?.savings_target ?? 0);
  const base = r.totalIncome > 0 ? r.totalIncome : salary;
  const tips: string[] = [];
  if (over.length) tips.push(`Review ${over.map((b) => name(b.category)).join(", ")}: they went over budget. Trimming non-essential items there is the easiest win.`);
  if (r.totalExpenses > 0 && r.nonEssential / r.totalExpenses > 0.3) tips.push(`Non-essential spending was ${Math.round((r.nonEssential / r.totalExpenses) * 100)}% of your expenses. Setting a smaller limit for it could free up cash.`);
  if (target > 0 && r.savings < target) tips.push(`You saved ${formatRM(r.savings)} against a target of ${formatRM(target)}. Moving the transfer to payday can make it easier to hit.`);
  if (r.net < 0) tips.push("Spending was above income received this month. Pick one or two categories to lower next month.");
  if (!tips.length) tips.push("Nice work: no problem areas stood out this month. Keep the same routine next month.");
  const label = new Date(`${m}-01T00:00:00`).toLocaleDateString("en-MY", { month: "long", year: "numeric" });
  const netTone = r.net < 0 ? "danger" : "primary";

  return (
    <>
      <PageHeader
        eyebrow="Monthly check-in"
        title={`Report · ${label}`}
        subtitle="What came in, what went out, and the small changes that make next month easier."
        actions={
          <>
            <MonthNav base="/reports" month={m} label={label} />
            <a href={`/reports/csv?m=${m}`} className="btn btn-ghost btn-sm print:hidden"><Download className="h-3.5 w-3.5" /> CSV</a>
            <PrintButton />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total income" value={formatRM(r.totalIncome)} tone="primary" icon={<Wallet className="h-4 w-4" />} hint="Received only" />
        <Stat label="Total expenses" value={formatRM(r.totalExpenses)} tone="accent" icon={<ReceiptText className="h-4 w-4" />} hint={`${formatRM(r.essential)} essential`} />
        <Stat label="Net cash flow" value={formatRM(r.net)} tone={netTone} icon={r.net < 0 ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />} hint={r.net < 0 ? "Spent more than came in" : "Kept this month"} />
        <Stat label="Average daily" value={formatRM(r.avgDaily)} tone="info" icon={<CalendarDays className="h-4 w-4" />} hint="Spending pace" />
      </div>

      <div className="card mt-3 grid grid-cols-2 divide-line/70 sm:grid-cols-4 sm:divide-x">
        {[
          { label: "Debt repaid", value: formatRM(r.debtRepaid), icon: <CreditCard className="h-3.5 w-3.5" /> },
          { label: "Debt outstanding", value: formatRM(r.debtOutstanding), icon: <CreditCard className="h-3.5 w-3.5" /> },
          { label: "Saved", value: formatRM(r.savings), icon: <PiggyBank className="h-3.5 w-3.5" /> },
          { label: "Variable / fixed", value: `${formatRM(r.variable)} / ${formatRM(r.fixed)}`, icon: <TrendingUp className="h-3.5 w-3.5" /> },
        ].map((s, i) => (
          <div key={s.label} className={`px-4 py-3.5 ${i < 2 ? "border-b border-line/70 sm:border-b-0" : ""} ${i % 2 === 1 ? "border-l border-line/70 sm:border-l-0" : ""}`}>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted">{s.icon}{s.label}</p>
            <p className="mt-1 text-sm font-extrabold tabular">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <Charts daily={r.daily} months={r.months} categories={r.byCategory.map((c) => ({ name: name(c.category), value: c.amount }))} fixedVar={[{ name: "Fixed", value: r.fixed }, { name: "Variable", value: r.variable }]} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card card-pad">
          <div className="mb-4 flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-base font-extrabold">Month-end review</h2>
          </div>
          <div className="space-y-4 text-sm">
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">Where your money went</p>
              {r.byCategory.length === 0 ? <p className="text-muted">No expenses recorded.</p> : (
                <div className="flex flex-wrap gap-1.5">
                  {r.byCategory.slice(0, 5).map((c) => (
                    <span key={c.category} className="inline-flex items-center gap-1 rounded-full bg-surface2 px-2.5 py-1 text-xs font-semibold">
                      {CATEGORY_EMOJI[c.category] ?? "✨"} {name(c.category)} <span className="text-muted">· {formatRM(c.amount)}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-start gap-2.5">
              <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg ${over.length ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary dark:bg-primary/15"}`}>
                <Target className="h-3.5 w-3.5" />
              </span>
              <p>
                <span className="font-semibold">Budgets over:</span>{" "}
                {over.length ? over.map((b) => `${name(b.category)} (+${formatRM(b.spent - b.budget)})`).join(", ") : "none — all inside plan."}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary dark:bg-primary/15">
                <PiggyBank className="h-3.5 w-3.5" />
              </span>
              <p><span className="font-semibold">Saved {formatRM(r.savings)}</span> and repaid <span className="font-semibold">{formatRM(r.debtRepaid)}</span> of debt.</p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-info-soft text-info"><Wallet className="h-3.5 w-3.5" /></span>
              <p>
                {base > 0
                  ? r.totalExpenses <= base
                    ? `You stayed within your income: ${formatRM(r.totalExpenses)} spent of ${formatRM(base)}.`
                    : `You spent ${formatRM(r.totalExpenses - base)} more than your income.`
                  : "Add income or a salary in Settings to see whether you stayed within it."}
              </p>
            </div>
          </div>
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent-soft text-accent"><Lightbulb className="h-4 w-4" /></span>
            <h2 className="text-base font-extrabold">Suggestions for next month</h2>
          </div>
          <ul className="space-y-3 text-sm">
            {tips.map((t) => (
              <li key={t} className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span className="leading-relaxed text-muted">{t}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-line/80 px-5 py-4">
            <h2 className="text-base font-extrabold">Comparison with previous months</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line/70 text-[10px] uppercase tracking-wide text-muted">
                  <th className="px-5 py-2.5 font-bold">Month</th>
                  <th className="px-3 py-2.5 text-right font-bold">Income</th>
                  <th className="px-3 py-2.5 text-right font-bold">Expenses</th>
                  <th className="px-5 py-2.5 text-right font-bold">Net</th>
                </tr>
              </thead>
              <tbody>
                {[...r.months].reverse().map((x) => (
                  <tr key={x.m} className={`border-b border-line/50 last:border-0 ${x.m === m ? "bg-primary-soft/60 dark:bg-primary/10" : ""}`}>
                    <td className={`px-5 py-2.5 ${x.m === m ? "font-bold" : ""}`}>{monthLabel(x.m)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{formatRM(x.income)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{formatRM(x.expenses)}</td>
                    <td className={`px-5 py-2.5 text-right font-semibold tabular ${x.income - x.expenses < 0 ? "text-danger" : "text-primary"}`}>{formatRM(x.income - x.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5 print:break-inside-avoid">
          <h2 className="mb-3 text-base font-extrabold">Budget performance</h2>
          {r.budgetPerf.length === 0 ? (
            <Empty icon={<Target className="h-5 w-5" />} title="No budgets for this month">
              Set category limits in Budgets to see how each one performed.
            </Empty>
          ) : (
            <div className="space-y-3.5">
              {r.budgetPerf.map((b) => {
                const pct = b.budget > 0 ? (b.spent / b.budget) * 100 : 0;
                return (
                  <div key={b.category}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-semibold"><span>{CATEGORY_EMOJI[b.category] ?? "✨"}</span>{name(b.category)}</span>
                      <span className={`font-bold tabular ${pct > 100 ? "text-danger" : "text-muted"}`}>{formatRM(b.spent)} / {formatRM(b.budget)}</span>
                    </div>
                    <Bar pct={pct} tone={pct > 100 ? "danger" : pct >= 75 ? "accent" : "primary"} />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <p className="mt-6 text-center text-xs text-muted print:hidden">
        Numbers are based on what you’ve recorded. <Link href="/transactions" className="font-semibold text-primary hover:underline">Review transactions</Link> if something looks off.
      </p>
    </>
  );
}
