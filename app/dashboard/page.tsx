import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Info,
  Landmark,
  ReceiptText,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import Mascot from "../mascot";
import QuickAdd from "../ui/quick-add";
import { Bar, Empty, PageHeader, Stat } from "../ui/kit";
import { budgetStatus, dailyLimit, daysUntil, formatRM, nextSalaryDate, safeToSpend } from "@/lib/finance/calc";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { klNow, klYmd, ymd } from "@/lib/kl";
import { dueIn } from "@/lib/dates";
import { CATEGORIES, CATEGORY_EMOJI } from "@/lib/categories";
import { buildAlerts } from "@/lib/finance/alerts";

export const dynamic = "force-dynamic";

const dayDiff = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / 86400000);
const shortDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

export default async function Dashboard() {
  const sb = await supabaseServer();
  const today = klNow();
  const todayStr = ymd(today), monthStr = todayStr.slice(0, 7);
  const mon = new Date(today); mon.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const weekStr = ymd(mon);
  const d7 = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
  const since = [weekStr, d7, `${monthStr}-01`].sort()[0];
  const [{ data: p }, { data: acc }, { data: exp }, { data: inc }, { data: debts }, { data: occ }, { data: reps }, { data: cms }, { data: buds }] = await Promise.all([
    sb.from("profiles").select("*").single(),
    sb.rpc("get_cash_balance"),
    fetchAll((a, b) => sb.from("expenses").select("amount, payment_method, spent_at, category, is_essential").gte("spent_at", `${since}T00:00:00+08:00`).order("id").range(a, b)).then((data) => ({ data })),
    sb.from("income").select("amount, income_date, status").gte("income_date", `${monthStr}-01`).limit(1000),
    sb.from("debts").select("id, name, current_balance, min_payment, due_day"),
    sb.from("commitment_occurrences").select("amount, due_date, commitments(name)").neq("status", "paid"),
    sb.from("debt_repayments").select("debt_id, amount, paid_on").gte("paid_on", `${monthStr}-01`).limit(1000),
    sb.from("commitments").select("debt_id").eq("is_active", true),
    sb.from("budgets").select("category, amount").eq("period", `${monthStr}-01`),
  ]);
  const expenses = (exp ?? []).map((e) => ({ amount: Number(e.amount), payment_method: e.payment_method as string, day: klYmd(e.spent_at), category: e.category as string, essential: !!e.is_essential }));
  const sumBy = (f: (d: string) => boolean) => expenses.filter((e) => f(e.day)).reduce((s, e) => s + Math.round(e.amount * 100), 0) / 100;
  const spentToday = sumBy((d) => d === todayStr), spentWeek = sumBy((d) => d >= weekStr), spentMonth = sumBy((d) => d.startsWith(monthStr));
  const essentialMonth = expenses.filter((e) => e.essential && e.day.startsWith(monthStr)).reduce((s, e) => s + Math.round(e.amount * 100), 0) / 100;
  const received = (inc ?? []).filter((i) => i.status === "received");
  const incomeMonth = received.filter((i) => String(i.income_date).startsWith(monthStr)).reduce((s, i) => s + Math.round(Number(i.amount) * 100), 0) / 100;
  const outstanding = (debts ?? []).reduce((s, d) => s + Math.round(Number(d.current_balance) * 100), 0) / 100;
  const cash = Number(acc ?? 0); // computed in the database by get_cash_balance()
  const nextPay = nextSalaryDate(today, p?.salary_day ?? 25), nextPayStr = ymd(nextPay);
  const unpaidCommitments = (occ ?? []).filter((o) => o.due_date < nextPayStr).reduce((s, o) => s + Math.round(Number(o.amount) * 100), 0) / 100;
  const linked = new Set((cms ?? []).map((c) => c.debt_id).filter(Boolean));
  // Debts paid through a commitment are already counted above, so they are skipped here (no double counting)
  const plannedDebt = (debts ?? []).filter((d) => !linked.has(d.id) && Number(d.current_balance) > 0).reduce((s, d) => {
    const due = d.due_day ? ymd(dueIn(today.getFullYear(), today.getMonth(), d.due_day)) : null;
    if (due && due >= nextPayStr) return s;
    const paid = (reps ?? []).filter((r) => r.debt_id === d.id && String(r.paid_on).startsWith(monthStr)).reduce((a, r) => a + Math.round(Number(r.amount) * 100), 0);
    return s + Math.max(0, Math.round(Number(d.min_payment) * 100) - paid);
  }, 0) / 100;
  // Income already in the balance is not added again (avoids double counting)
  const safe = safeToSpend({ availableCash: cash, incomeReceived: 0, unpaidCommitments, plannedDebtPayments: plannedDebt,
    plannedSavings: Number(p?.savings_target ?? 0), emergencyReserve: Number(p?.emergency_reserve ?? 0), otherReserved: Number(p?.other_reserved ?? 0) });
  const days = daysUntil(today, nextPay);
  const limit = dailyLimit(safe, days);
  const todayPct = limit > 0 ? Math.min(100, Math.round((spentToday / limit) * 100)) : spentToday > 0 ? 100 : 0;
  const last7 = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
  const soon = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3));
  const overdue: string[] = [], approaching: string[] = [];
  (occ ?? []).forEach((o) => { const n = (o.commitments as unknown as { name?: string } | null)?.name ?? "A commitment"; if (o.due_date < todayStr) overdue.push(n); else if (o.due_date <= soon) approaching.push(n); });
  (debts ?? []).filter((d) => !linked.has(d.id) && Number(d.current_balance) > 0 && Number(d.min_payment) > 0 && d.due_day).forEach((d) => {
    const paid = (reps ?? []).filter((r) => r.debt_id === d.id && String(r.paid_on).startsWith(monthStr)).reduce((a, r) => a + Math.round(Number(r.amount) * 100), 0);
    if (paid >= Math.round(Number(d.min_payment) * 100)) return;
    const due = ymd(dueIn(today.getFullYear(), today.getMonth(), d.due_day));
    if (due < todayStr) overdue.push(`Payment for ${d.name}`); else if (due <= soon) approaching.push(`Payment for ${d.name}`);
  });
  const budgetRows = (buds ?? []).map((b) => ({ label: CATEGORIES.find((c) => c[0] === b.category)?.[1] ?? b.category, emoji: CATEGORY_EMOJI[b.category] ?? "✨", budget: Number(b.amount),
    spent: expenses.filter((e) => e.category === b.category && e.day.startsWith(monthStr)).reduce((s, e) => s + Math.round(e.amount * 100), 0) / 100 }));
  const projected = (Math.round(cash * 100) - Math.round(unpaidCommitments * 100) - Math.round(plannedDebt * 100)) / 100;
  const alerts = buildAlerts({ spentToday, dailyLimit: limit, avg7: sumBy((d) => d >= last7) / 7, warnPct: Number(p?.warn_threshold_pct ?? 75),
    budgets: budgetRows, overdue, approaching, projectedAfterObligations: projected });
  const byCat: Record<string, number> = {};
  expenses.filter((e) => !e.essential && e.day.startsWith(monthStr)).forEach((e) => { byCat[e.category] = (byCat[e.category] ?? 0) + e.amount; });
  const trim = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => ({ label: CATEGORIES.find((c) => c[0] === k)?.[1] ?? k, emoji: CATEGORY_EMOJI[k] ?? "✨", value: v }));
  const lines: [string, number, boolean][] = [["Cash on hand", cash, false], ["Unpaid commitments before payday", unpaidCommitments, true], ["Planned debt payments", plannedDebt, true],
    ["Planned savings", Number(p?.savings_target ?? 0), true], ["Emergency reserve", Number(p?.emergency_reserve ?? 0), true], ["Other reserved funds", Number(p?.other_reserved ?? 0), true]];
  const bad = safe <= 0;
  const hour = today.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = today.toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long" });
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i));
    const key = ymd(d);
    return { key, label: d.toLocaleDateString("en-MY", { weekday: "narrow" }), amount: sumBy((x) => x === key), isToday: key === todayStr };
  });
  const weekMax = Math.max(1, ...week.map((w) => w.amount));
  const upcoming = (occ ?? [])
    .slice()
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
    .slice(0, 4)
    .map((o) => ({ name: (o.commitments as unknown as { name?: string } | null)?.name ?? "Commitment", due: String(o.due_date), amount: Number(o.amount) }));
  const topBudgets = [...budgetRows].sort((a, b) => (b.budget > 0 ? b.spent / b.budget : 0) - (a.budget > 0 ? a.spent / a.budget : 0)).slice(0, 4);
  const warnPct = Number(p?.warn_threshold_pct ?? 75);

  return (
    <>
      <PageHeader eyebrow={dateLabel} title={greeting} subtitle="Here’s where your money stands today." />

      {/* Safe-to-spend hero */}
      <section
        className={`relative overflow-hidden rounded-[2rem] p-5 text-white shadow-glow sm:p-7 ${
          bad
            ? "bg-gradient-to-br from-[#c8443f] via-[#c03a3a] to-[#9d2c2c] shadow-[0_18px_44px_-18px_rgba(192,58,58,0.65)]"
            : "bg-gradient-to-br from-[#0f9a6d] via-[#109469] to-[#0a6d50]"
        }`}
      >
        <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">Safe to spend</p>
            <p className="mt-1 text-[2.6rem] font-extrabold leading-none tabular sm:text-5xl">{formatRM(Math.max(0, safe))}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85">
              {bad ? (
                <>Your reserves and savings target currently exceed your cash by <b className="text-white">{formatRM(Math.abs(safe))}</b>. Review non-essential spending first.</>
              ) : (
                <>That’s about <b className="text-white">{formatRM(limit)} a day</b> for {days} day{days > 1 ? "s" : ""} until payday on {nextPay.toLocaleDateString("en-MY", { day: "numeric", month: "short" })}.</>
              )}
            </p>
          </div>
          <div className="hidden animate-float sm:block">
            <Mascot size={78} mood={bad ? "worried" : "happy"} />
          </div>
        </div>

        <div className="relative mt-5 rounded-2xl bg-white/12 p-3.5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3 text-xs font-bold">
            <span className="text-white/80">Spent today</span>
            {limit > 0 ? (
              <span className="tabular">{formatRM(spentToday)} <span className="font-medium text-white/60">of {formatRM(limit)} daily limit</span></span>
            ) : (
              <span className="font-medium text-white/70">Daily limit paused until reserves are covered</span>
            )}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white transition-[width] duration-700 ease-out" style={{ width: `${todayPct}%` }} />
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <QuickAdd variant="hero" label="Add expense" />
          <Link href="/budgets" className="btn bg-white/12 text-white hover:bg-white/20">
            <Target className="h-4 w-4" /> View budgets
          </Link>
        </div>
      </section>

      {alerts.length > 0 && (
        <div className="mt-4 space-y-2">
          {alerts.map((a, i) => (
            <div
              key={i}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-sm animate-pop-in ${
                a.level === "bad"
                  ? "border-danger/25 bg-danger-soft text-danger"
                  : "border-accent/25 bg-accent-soft text-ink"
              }`}
              style={{ animationDelay: `${i * 40}ms` }}
            >
              {a.level === "bad" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
              <p className="font-medium leading-snug">{a.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* Primary numbers */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Income this month" value={formatRM(incomeMonth)} tone="primary" icon={<Wallet className="h-4 w-4" />}
          hint={Number(p?.expected_salary ?? 0) > 0 ? `of ${formatRM(Number(p?.expected_salary))} expected` : "Received so far"} />
        <Stat label="Expenses this month" value={formatRM(spentMonth)} tone="accent" icon={<ReceiptText className="h-4 w-4" />}
          hint={`${formatRM(essentialMonth)} essential`} />
        <Stat label="Cash on hand" value={formatRM(cash)} tone="info" icon={<Landmark className="h-4 w-4" />}
          hint="Cash, bank and e-wallet" />
        <Stat label="Outstanding debt" value={formatRM(outstanding)} tone="danger" icon={<CreditCard className="h-4 w-4" />}
          hint={plannedDebt > 0 ? `${formatRM(plannedDebt)} planned before payday` : "No payments planned"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        {/* Spending rhythm */}
        <section className="card card-pad lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold">Last 7 days</h2>
              <p className="text-xs text-muted">{formatRM(week.reduce((s, w) => s + w.amount, 0))} in the last 7 days</p>
            </div>
            <span className="badge badge-neutral">This week {formatRM(spentWeek)}</span>
          </div>
          <div className="mt-5 flex h-32 items-end gap-2">
            {week.map((w) => (
              <div key={w.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${w.key}: ${formatRM(w.amount)}`}>
                <span className="text-[10px] font-bold tabular text-muted opacity-0 transition-opacity group-hover:opacity-100">{w.amount > 0 ? formatRM(w.amount) : ""}</span>
                <div
                  className={`w-full rounded-t-lg transition-all duration-500 ${w.isToday ? "bg-primary" : "bg-primary/25 group-hover:bg-primary/40"}`}
                  style={{ height: `${Math.max(6, (w.amount / weekMax) * 100)}%` }}
                />
                <span className={`text-[10px] font-bold ${w.isToday ? "text-primary" : "text-muted"}`}>{w.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-line/80 pt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">First places to trim</p>
            {trim.length === 0 ? (
              <p className="text-sm text-muted">No non-essential spending recorded this month yet. Nice.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {trim.map((t) => (
                  <span key={t.label} className="inline-flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1.5 text-xs font-semibold">
                    <span>{t.emoji}</span> {t.label} <span className="text-muted">· {formatRM(t.value)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Upcoming */}
        <section className="card lg:col-span-2">
          <div className="flex items-center justify-between gap-2 border-b border-line/80 px-5 py-4">
            <h2 className="text-base font-extrabold">Coming up</h2>
            <Link href="/calendar" className="text-xs font-bold text-primary hover:underline">Calendar</Link>
          </div>
          {upcoming.length === 0 ? (
            <Empty icon={<CalendarClock className="h-5 w-5" />} title="Nothing scheduled">
              Recurring bills will show up here once you add them.
            </Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {upcoming.map((u) => {
                const diff = dayDiff(todayStr, u.due);
                const late = diff < 0;
                return (
                  <li key={`${u.name}-${u.due}`} className="flex items-center gap-3 px-5 py-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${late ? "bg-danger-soft text-danger" : diff <= 3 ? "bg-accent-soft text-accent" : "bg-surface2 text-muted"}`}>
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{u.name}</p>
                      <p className={`text-xs ${late ? "font-semibold text-danger" : "text-muted"}`}>
                        {late ? `${Math.abs(diff)} day${Math.abs(diff) === 1 ? "" : "s"} overdue` : diff === 0 ? "Due today" : diff === 1 ? "Due tomorrow" : `Due in ${diff} days`} · {shortDate(u.due)}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular">{formatRM(u.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Budgets */}
      {topBudgets.length > 0 && (
        <section className="card card-pad mt-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              <h2 className="text-base font-extrabold">Budget pulse</h2>
            </div>
            <Link href="/budgets" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {topBudgets.map((b) => {
              const pct = b.budget > 0 ? (b.spent / b.budget) * 100 : 0;
              const st = budgetStatus(b.budget, b.spent, warnPct);
              return (
                <div key={b.label}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                      <span>{b.emoji}</span><span className="truncate">{b.label}</span>
                    </span>
                    <span className={`shrink-0 text-xs font-bold tabular ${st === "over" ? "text-danger" : st === "warning" ? "text-accent" : "text-muted"}`}>
                      {formatRM(b.spent)} / {formatRM(b.budget)}
                    </span>
                  </div>
                  <Bar pct={pct} tone={st === "over" ? "danger" : st === "warning" ? "accent" : "primary"} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact summary strip */}
      <div className="card mt-4 grid grid-cols-2 divide-line/70 sm:grid-cols-4 sm:divide-x">
        {[
          { label: "Spent today", value: formatRM(spentToday), icon: <Banknote className="h-3.5 w-3.5" /> },
          { label: "This week", value: formatRM(spentWeek), icon: <Sparkles className="h-3.5 w-3.5" /> },
          { label: "Unpaid before payday", value: formatRM(unpaidCommitments), icon: <CalendarClock className="h-3.5 w-3.5" /> },
          { label: "Expected salary", value: formatRM(Number(p?.expected_salary ?? 0)), icon: <Wallet className="h-3.5 w-3.5" /> },
        ].map((s, i) => (
          <div key={s.label} className={`px-4 py-3.5 ${i < 2 ? "border-b border-line/70 sm:border-b-0" : ""} ${i % 2 === 1 ? "border-l border-line/70 sm:border-l-0" : ""}`}>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted">{s.icon}{s.label}</p>
            <p className="mt-1 text-sm font-extrabold tabular">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Transparency */}
      <details className="disclosure card mt-4">
        <summary className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="flex items-center gap-2 text-sm font-bold"><Info className="h-4 w-4 text-muted" /> How safe-to-spend is calculated</span>
          <ChevronDown className="chev h-4 w-4 text-muted" />
        </summary>
        <div className="border-t border-line/80 px-5 py-4 text-sm">
          {lines.map(([t, v, minus]) => (
            <div key={t} className="flex justify-between py-0.5">
              <span className="text-muted">{minus ? "− " : ""}{t}</span>
              <span className="font-semibold tabular">{formatRM(v)}</span>
            </div>
          ))}
          <div className="mt-1 flex justify-between border-t border-line pt-2 font-bold">
            <span>= Safe-to-spend</span>
            <span className={`tabular ${bad ? "text-danger" : "text-primary"}`}>{formatRM(safe)}</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Income that is only expected is not counted, and credit limits, borrowed money and unpaid card balances are never treated as cash. Alerts appear here on the dashboard only; no emails, push or WhatsApp messages are sent.
          </p>
        </div>
      </details>
    </>
  );
}
