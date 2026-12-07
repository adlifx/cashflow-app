import { CalendarClock, ChevronDown, CreditCard, Landmark, Percent, Plus, TrendingDown } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import SubmitButton from "../ui/submit-button";
import { Bar, Empty, PageHeader, Stat } from "../ui/kit";
import { addDebt, deleteDebt, repay, adjustBalance } from "../debt-actions";
import { formatRM, payoffMonths } from "@/lib/finance/calc";
import { klNow, ymd } from "@/lib/kl";
import { addMonths, dueIn } from "@/lib/dates";

export const dynamic = "force-dynamic";
const TYPES = ["bank", "friend", "family", "credit_card", "bnpl", "other"];
const cents = (n: unknown) => Math.round(Number(n) * 100);

export default async function Debts({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const [{ data: debts }, { data: reps }, { data: adjs }, { data: prof }] = await Promise.all([
    sb.from("debts").select("*").order("created_at"),
    sb.from("debt_repayments").select("*").order("paid_on", { ascending: false }).limit(300),
    sb.from("debt_adjustments").select("*").order("created_at", { ascending: false }).limit(100),
    sb.from("profiles").select("expected_salary").single(),
  ]);
  const list = debts ?? [];
  const today = klNow(), todayStr = ymd(today), month = todayStr.slice(0, 7);
  const total = list.reduce((s, d) => s + cents(d.current_balance), 0) / 100;
  const minTotal = list.filter((d) => Number(d.current_balance) > 0).reduce((s, d) => s + cents(d.min_payment), 0) / 100;
  const salary = Number(prof?.expected_salary ?? 0);
  const active = list.filter((d) => Number(d.current_balance) > 0).length;

  return (
    <>
      <PageHeader
        eyebrow="Owe less"
        title="Debts"
        subtitle="Track balances, record repayments and see roughly when each one clears."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Outstanding" value={formatRM(total)} tone="danger" icon={<CreditCard className="h-4 w-4" />} hint={`${active} active ${active === 1 ? "debt" : "debts"}`} />
        <Stat label="Minimum / month" value={formatRM(minTotal)} tone="accent" icon={<CalendarClock className="h-4 w-4" />} hint="Across all debts" />
        <Stat className="col-span-2 sm:col-span-1" label="Share of salary" value={salary > 0 ? `${((minTotal / salary) * 100).toFixed(1)}%` : "—"} tone="neutral" icon={<Percent className="h-4 w-4" />} hint={salary > 0 ? "Of expected salary" : "Add salary in Settings"} />
      </div>

      <details className="disclosure card mb-4" open={list.length === 0}>
        <summary className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Plus className="h-4 w-4" /></span>
            <span>
              <span className="block text-sm font-extrabold">Add a debt</span>
              <span className="block text-xs text-muted">Loans, cards, BNPL or money owed to people.</span>
            </span>
          </span>
          <ChevronDown className="chev h-4 w-4 shrink-0 text-muted" />
        </summary>
        <form action={addDebt} className="grid gap-3 border-t border-line/80 px-5 py-5 sm:grid-cols-2">
          <label className="block"><span className="label">Debt name</span><input name="name" required maxLength={80} placeholder="e.g. Car loan" className="input" /></label>
          <label className="block"><span className="label">Lender or person owed</span><input name="lender" required maxLength={80} placeholder="e.g. Maybank" className="input" /></label>
          <label className="block"><span className="label">Type</span><select name="debt_type" className="input">{TYPES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}</select></label>
          <label className="block"><span className="label">Frequency</span><select name="frequency" className="input"><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="one_time">One-time</option></select></label>
          <label className="block"><span className="label">Original amount (RM)</span><input name="original_amount" type="number" step="0.01" min="0" required placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Outstanding balance now (RM)</span><input name="current_balance" type="number" step="0.01" min="0" required placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Interest % per year</span><input name="interest_rate" type="number" step="0.01" min="0" placeholder="0 if none" className="input tabular" /></label>
          <label className="block"><span className="label">Minimum monthly payment (RM)</span><input name="min_payment" type="number" step="0.01" min="0" placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Payment day of month</span><input name="due_day" type="number" min="1" max="31" placeholder="1–31" className="input tabular" /></label>
          <label className="block"><span className="label">Notes (optional)</span><input name="notes" maxLength={300} placeholder="Anything to remember" className="input" /></label>
          <label className="block"><span className="label">Start date</span><input name="start_date" type="date" className="input" /></label>
          <label className="block"><span className="label">Expected settlement</span><input name="expected_settlement" type="date" className="input" /></label>
          <div className="sm:col-span-2"><SubmitButton className="btn btn-primary w-full" pendingText="Adding debt…"><Plus className="h-4 w-4" /> Add debt</SubmitButton></div>
        </form>
      </details>

      {list.length === 0 ? (
        <div className="card">
          <Empty icon={<CreditCard className="h-5 w-5" />} title="No debts recorded">
            Add one above to track repayments, balances and payoff dates. Borrowed money is never counted as cash.
          </Empty>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((d) => {
            const bal = Number(d.current_balance), orig = Number(d.original_amount);
            const pct = orig > 0 ? Math.min(100, Math.max(0, ((orig - bal) / orig) * 100)) : bal <= 0 ? 100 : 0;
            const myReps = (reps ?? []).filter((r) => r.debt_id === d.id), myAdjs = (adjs ?? []).filter((a) => a.debt_id === d.id);
            const paidMonth = myReps.filter((r) => String(r.paid_on).startsWith(month)).reduce((s, r) => s + cents(r.amount), 0) / 100;
            let due = "";
            let overdue = false;
            if (d.due_day && bal > 0) {
              const thisDue = dueIn(today.getFullYear(), today.getMonth(), d.due_day);
              overdue = ymd(thisDue) < todayStr && paidMonth < Number(d.min_payment) && Number(d.min_payment) > 0;
              const next = ymd(thisDue) >= todayStr ? thisDue : dueIn(addMonths(today, 1).getFullYear(), addMonths(today, 1).getMonth(), d.due_day);
              due = ymd(next);
            }
            const months = payoffMonths(bal, Number(d.interest_rate), Number(d.min_payment));
            const payoff = bal <= 0 ? "Paid off" : months === null ? "Won’t clear at the current payment" : `${addMonths(today, months).toLocaleDateString("en-MY", { month: "short", year: "numeric" })} · ${months} months`;
            const paidOff = bal <= 0;
            return (
              <section key={d.id} className={`card overflow-hidden ${paidOff ? "opacity-80" : ""}`}>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold">{d.name}</h2>
                        {overdue && <span className="badge badge-bad">overdue</span>}
                        {paidOff && <span className="badge badge-ok">paid off</span>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {d.lender} · {String(d.debt_type).replace("_", " ")}{Number(d.interest_rate) > 0 ? ` · ${d.interest_rate}% p.a.` : ""}
                      </p>
                    </div>
                    <form action={deleteDebt}>
                      <input type="hidden" name="id" value={d.id} />
                      <ConfirmButton compact label="Delete" message="Delete this debt and its history?" />
                    </form>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-2xl font-extrabold tabular">{formatRM(bal)}</p>
                      <p className="text-xs text-muted">remaining of {formatRM(orig)}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-semibold text-primary tabular">{formatRM(Number(d.min_payment))}<span className="font-normal text-muted">/mo min</span></p>
                      <p className="mt-0.5 text-muted">Paid this month {formatRM(paidMonth)}</p>
                    </div>
                  </div>
                  <Bar pct={pct} tone={paidOff ? "primary" : pct >= 66 ? "primary" : "accent"} className="mt-3" />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><TrendingDown className="h-3.5 w-3.5" /> {paidOff ? "Fully repaid" : `Payoff ${payoff}`}</span>
                    <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> {overdue ? `Was due ${due}` : due ? `Next due ${due}` : "No due day set"}</span>
                  </div>

                  {bal > 0 && (
                    <form action={repay} className="mt-4 rounded-2xl bg-surface2/60 p-3">
                      <input type="hidden" name="debt_id" value={d.id} /><input type="hidden" name="request_id" value={crypto.randomUUID()} />
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Record a repayment</p>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
                        <input name="amount" type="number" step="0.01" min="0.01" max={bal} required defaultValue={Number(d.min_payment) > 0 ? Math.min(bal, Number(d.min_payment)) : undefined} placeholder="Amount (RM)" aria-label="Repayment amount" className="input tabular" />
                        <input name="paid_on" type="date" required defaultValue={todayStr} aria-label="Paid on" className="input" />
                        <select name="payment_method" aria-label="Payment method" className="input"><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="debit_card">Debit card</option><option value="e_wallet">E-wallet</option><option value="other">Other</option></select>
                        <SubmitButton className="btn btn-primary" pendingText="Recording…"><Landmark className="h-4 w-4" /> Record</SubmitButton>
                      </div>
                      <p className="mt-2 text-[11px] text-muted">This creates one expense, lowers the balance, and never counts the cash twice.</p>
                    </form>
                  )}
                </div>

                <details className="disclosure border-t border-line/70">
                  <summary className="flex items-center justify-between px-5 py-3 text-sm font-semibold text-muted">
                    History & balance adjustment
                    <ChevronDown className="chev h-4 w-4" />
                  </summary>
                  <div className="border-t border-line/70 px-5 py-4 text-sm">
                    <ul className="space-y-1.5">
                      {myReps.map((r) => (
                        <li key={r.id} className="flex justify-between gap-3">
                          <span className="text-muted">{r.paid_on}</span>
                          <span className="tabular">−{formatRM(Number(r.amount))} <span className="text-muted">→ {formatRM(Number(r.balance_after))}</span></span>
                        </li>
                      ))}
                      {myAdjs.map((a) => (
                        <li key={a.id} className="text-xs text-muted">{String(a.created_at).slice(0, 10)}: adjusted {formatRM(Number(a.old_balance))} to {formatRM(Number(a.new_balance))}. Reason: {a.reason}</li>
                      ))}
                      {myReps.length + myAdjs.length === 0 && <li className="text-muted">No history yet.</li>}
                    </ul>
                    <form action={adjustBalance} className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <input type="hidden" name="debt_id" value={d.id} />
                      <input name="new_balance" type="number" step="0.01" min="0" required placeholder="New balance (RM)" aria-label="New balance" className="input tabular" />
                      <input name="reason" required maxLength={200} placeholder="Reason (e.g. interest added)" aria-label="Reason" className="input" />
                      <SubmitButton className="btn btn-ghost" pendingText="Adjusting…">Adjust</SubmitButton>
                    </form>
                    <p className="mt-2 text-[11px] text-muted">An adjustment only changes the debt balance. It does not touch your cash.</p>
                  </div>
                </details>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
