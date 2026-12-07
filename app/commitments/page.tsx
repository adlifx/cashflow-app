import { CalendarClock, Check, ChevronDown, Plus, Repeat } from "lucide-react";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import SubmitButton from "../ui/submit-button";
import { Empty, PageHeader, Stat } from "../ui/kit";
import { addCommitment, deleteCommitment, payCommitment } from "../debt-actions";
import { formatRM } from "@/lib/finance/calc";
import { klNow, ymd } from "@/lib/kl";
import { addMonths, dueIn } from "@/lib/dates";

export const dynamic = "force-dynamic";
const cents = (n: unknown) => Math.round(Number(n) * 100);

export default async function Commitments({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const today = klNow(), todayStr = ymd(today), month = todayStr.slice(0, 7);
  const { data: cms } = await sb.from("commitments").select("*").eq("is_active", true).order("due_day");
  const months = [today, addMonths(today, 1)];
  // Generate this month's and next month's records; the unique key (commitment, month) makes this safe to repeat.
  const gen = (cms ?? []).flatMap((c) => months.flatMap((m) => {
    const due = dueIn(m.getFullYear(), m.getMonth(), c.due_day), ds = ymd(due);
    if (ds.slice(0, 7) < String(c.start_date).slice(0, 7) || (c.end_date && ds > c.end_date)) return [];
    return [{ user_id: user!.id, commitment_id: c.id, period: `${ds.slice(0, 7)}-01`, due_date: ds, amount: c.amount }];
  }));
  if (gen.length) await sb.from("commitment_occurrences").upsert(gen, { onConflict: "commitment_id,period", ignoreDuplicates: true });
  const [{ data: occ }, { data: debts }] = await Promise.all([
    sb.from("commitment_occurrences").select("*, commitments(name)").gte("period", `${month}-01`).order("due_date"),
    sb.from("debts").select("id, name").order("name"),
  ]);
  const list = occ ?? [];
  const unpaid = list.filter((o) => o.status !== "paid").reduce((s, o) => s + cents(o.amount), 0) / 100;
  const monthly = (cms ?? []).reduce((s, c) => s + cents(c.amount), 0) / 100;
  const next = list.find((o) => o.status !== "paid" && o.due_date >= todayStr);

  const groups: { key: string; items: typeof list }[] = [];
  for (const o of list) {
    const key = String(o.period).slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(o);
    else groups.push({ key, items: [o] });
  }

  return (
    <>
      <PageHeader
        eyebrow="Fixed bills"
        title="Commitments"
        subtitle="Rent, loans, subscriptions and bills that repeat every month. Mark them paid in one tap."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="This month’s plan" value={formatRM(monthly)} tone="info" icon={<Repeat className="h-4 w-4" />} hint={`${(cms ?? []).length} active`} />
        <Stat label="Still unpaid" value={formatRM(unpaid)} tone="accent" icon={<CalendarClock className="h-4 w-4" />} hint="This month and next" />
        <Stat className="col-span-2 sm:col-span-1" label="Next due" value={next ? formatRM(Number(next.amount)) : "—"} tone="neutral" icon={<Check className="h-4 w-4" />} hint={next ? next.due_date : "Nothing scheduled"} />
      </div>

      <details className="disclosure card mb-4" open={(cms ?? []).length === 0}>
        <summary className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Plus className="h-4 w-4" /></span>
            <span>
              <span className="block text-sm font-extrabold">Add a monthly commitment</span>
              <span className="block text-xs text-muted">Due day, amount, optional end date and debt link.</span>
            </span>
          </span>
          <ChevronDown className="chev h-4 w-4 shrink-0 text-muted" />
        </summary>
        <form action={addCommitment} className="grid gap-3 border-t border-line/80 px-5 py-5 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="label">Name</span><input name="name" required maxLength={80} placeholder="e.g. Car loan, Rent, Internet" className="input" /></label>
          <label className="block"><span className="label">Amount (RM)</span><input name="amount" type="number" step="0.01" min="0.01" required placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Due day of month</span><input name="due_day" type="number" min="1" max="31" required placeholder="1–31" className="input tabular" /></label>
          <label className="block"><span className="label">Start date</span><input name="start_date" type="date" required defaultValue={todayStr} className="input" /></label>
          <label className="block"><span className="label">End date (optional)</span><input name="end_date" type="date" className="input" /></label>
          <label className="block sm:col-span-2"><span className="label">Linked debt (optional)</span>
            <select name="debt_id" className="input"><option value="">Not linked to a debt</option>{(debts ?? []).map((d) => <option key={d.id} value={d.id}>Pays debt: {d.name}</option>)}</select>
          </label>
          <div className="sm:col-span-2">
            <SubmitButton className="btn btn-primary w-full" pendingText="Adding commitment…"><Plus className="h-4 w-4" /> Add commitment</SubmitButton>
            <p className="mt-2 text-center text-[11px] text-muted">Linking a debt means marking it paid also reduces that debt, with only one expense recorded.</p>
          </div>
        </form>
      </details>

      {list.length === 0 ? (
        <div className="card">
          <Empty icon={<CalendarClock className="h-5 w-5" />} title="No commitments yet">
            Add rent, loans, bills and subscriptions above so safe-to-spend knows what’s coming.
          </Empty>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => (
            <section key={g.key} className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/80 bg-surface2/50 px-4 py-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">
                  {new Date(`${g.key}-01T00:00:00`).toLocaleDateString("en-MY", { month: "long", year: "numeric" })}
                </p>
                <p className="text-xs font-bold tabular text-muted">{formatRM(g.items.reduce((s, o) => s + cents(o.amount), 0) / 100)}</p>
              </div>
              <ul className="divide-y divide-line/70">
                {g.items.map((o) => {
                  const status = o.status === "paid" ? "paid" : o.due_date < todayStr ? "overdue" : "upcoming";
                  const badge = status === "paid" ? "badge-ok" : status === "overdue" ? "badge-bad" : "badge-neutral";
                  return (
                    <li key={o.id} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${status === "paid" ? "bg-primary-soft text-primary dark:bg-primary/15" : status === "overdue" ? "bg-danger-soft text-danger" : "bg-surface2 text-muted"}`}>
                            {status === "paid" ? <Check className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold">{o.commitments?.name}</p>
                              <span className={`badge ${badge}`}>{status}</span>
                            </div>
                            <p className="text-xs text-muted">Due {o.due_date} · {formatRM(Number(o.amount))}</p>
                          </div>
                        </div>
                        {status !== "paid" && (
                          <form action={payCommitment} className="flex flex-wrap items-center gap-2">
                            <input type="hidden" name="occ" value={o.id} /><input type="hidden" name="request_id" value={crypto.randomUUID()} />
                            <input type="date" name="paid_on" defaultValue={todayStr} required aria-label="Paid on" className="input !w-auto !py-1.5 text-xs" />
                            <select name="payment_method" aria-label="Payment method" className="input !w-auto !py-1.5 text-xs"><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="debit_card">Debit card</option><option value="e_wallet">E-wallet</option></select>
                            <SubmitButton className="btn btn-primary btn-sm" pendingText="Paying…"><Check className="h-3.5 w-3.5" /> Mark paid</SubmitButton>
                          </form>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {(cms ?? []).length > 0 && (
        <section className="card mt-4 overflow-hidden">
          <div className="border-b border-line/80 px-5 py-4">
            <h2 className="text-base font-extrabold">Your commitments</h2>
            <p className="text-xs text-muted">The repeating rules behind the schedule above.</p>
          </div>
          <ul className="divide-y divide-line/70">
            {(cms ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <span className="min-w-0 truncate"><span className="font-semibold">{c.name}</span> <span className="text-muted">· {formatRM(Number(c.amount))} on day {c.due_day}</span></span>
                <form action={deleteCommitment}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmButton compact message="Delete this commitment and its schedule? Paid expenses stay in Transactions." />
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
