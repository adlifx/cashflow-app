import { ChevronDown, Plus, TrendingUp, Wallet } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import SubmitButton from "../ui/submit-button";
import { Empty, PageHeader, Stat } from "../ui/kit";
import { addIncome, deleteIncome } from "../actions";
import { INCOME_TYPES } from "@/lib/categories";
import { formatRM } from "@/lib/finance/calc";
import { klNow, ymd } from "@/lib/kl";

export const dynamic = "force-dynamic";
const cents = (n: unknown) => Math.round(Number(n) * 100);
const TYPE_EMOJI: Record<string, string> = { salary: "💼", bonus: "🎁", freelance: "🧑‍💻", allowance: "🤝", other: "✨" };

export default async function Income({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const { data } = await sb.from("income").select("*").order("income_date", { ascending: false }).limit(200);
  const rows = data ?? [];
  const month = ymd(klNow()).slice(0, 7);
  const received = rows.filter((r) => r.status === "received" && String(r.income_date).startsWith(month)).reduce((s, r) => s + cents(r.amount), 0) / 100;
  const expected = rows.filter((r) => r.status === "expected" && String(r.income_date).startsWith(month)).reduce((s, r) => s + cents(r.amount), 0) / 100;
  const thisMonthCount = rows.filter((r) => String(r.income_date).startsWith(month)).length;

  const groups: { key: string; items: typeof rows }[] = [];
  const byMonth = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = String(r.income_date).slice(0, 7);
    const bucket = byMonth.get(key);
    if (bucket) bucket.push(r);
    else byMonth.set(key, [r]);
  }
  for (const [key, items] of byMonth) groups.push({ key, items });

  return (
    <>
      <PageHeader
        eyebrow="Money in"
        title="Income"
        subtitle="Salary, side income and anything else that actually landed in your account."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Received" value={formatRM(received)} tone="primary" icon={<Wallet className="h-4 w-4" />} hint="Counted in cash on hand" />
        <Stat label="Expected" value={formatRM(expected)} tone="accent" icon={<TrendingUp className="h-4 w-4" />} hint="Not counted until received" />
        <Stat className="col-span-2 sm:col-span-1" label="Entries" value={String(thisMonthCount)} tone="neutral" hint="This month" />
      </div>

      <details className="disclosure card mb-4" open={rows.length === 0}>
        <summary className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Plus className="h-4 w-4" /></span>
            <span>
              <span className="block text-sm font-extrabold">Add income</span>
              <span className="block text-xs text-muted">One-off or expected, salary or freelance.</span>
            </span>
          </span>
          <ChevronDown className="chev h-4 w-4 shrink-0 text-muted" />
        </summary>
        <form action={addIncome} className="grid gap-3 border-t border-line/80 px-5 py-5 sm:grid-cols-2">
          <input type="hidden" name="request_id" value={crypto.randomUUID()} />
          <label className="block">
            <span className="label">Source</span>
            <input name="source" required maxLength={80} placeholder="e.g. Employer" className="input" />
          </label>
          <label className="block">
            <span className="label">Amount</span>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-bold text-muted">RM</span>
              <input name="amount" required type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="0.00" className="input pl-11 font-semibold tabular" />
            </div>
          </label>
          <label className="block">
            <span className="label">Date</span>
            <input name="income_date" type="date" required defaultValue={ymd(klNow())} className="input" />
          </label>
          <label className="block">
            <span className="label">Type</span>
            <select name="income_type" className="input">
              {INCOME_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Status</span>
            <select name="status" className="input">
              <option value="received">Received — count it</option>
              <option value="expected">Expected — don’t count yet</option>
            </select>
          </label>
          <label className="block">
            <span className="label">Description (optional)</span>
            <input name="description" maxLength={120} placeholder="e.g. August salary" className="input" />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Notes (optional)</span>
            <input name="notes" maxLength={300} placeholder="Anything to remember" className="input" />
          </label>
          <div className="sm:col-span-2">
            <SubmitButton className="btn btn-primary w-full" pendingText="Saving income…"><Plus className="h-4 w-4" /> Add income</SubmitButton>
            <p className="mt-2 text-center text-[11px] text-muted">Moving money between your own accounts is not income, so don’t record it here.</p>
          </div>
        </form>
      </details>

      {rows.length === 0 ? (
        <div className="card">
          <Empty icon={<Wallet className="h-5 w-5" />} title="No income recorded yet">
            Add your salary above so safe-to-spend and reports can do their thing.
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
                <p className="text-xs font-bold tabular text-muted">
                  {formatRM(g.items.filter((r) => r.status === "received").reduce((s, r) => s + cents(r.amount), 0) / 100)} received
                </p>
              </div>
              <ul className="divide-y divide-line/70">
                {g.items.map((r) => (
                  <li key={r.id} className="list-row">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-lg dark:bg-primary/15">
                      {TYPE_EMOJI[r.income_type] ?? "✨"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{r.source}</p>
                        {r.status === "expected" && <span className="badge badge-warn shrink-0">expected</span>}
                      </div>
                      <p className="truncate text-xs text-muted">
                        {r.income_date} · {String(r.income_type).replace("_", " ")}{r.description ? ` · ${r.description}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                      <span className={`text-sm font-bold tabular ${r.status === "expected" ? "text-muted" : "text-primary"}`}>+{formatRM(Number(r.amount))}</span>
                      <form action={deleteIncome}>
                        <input type="hidden" name="id" value={r.id} />
                        <ConfirmButton compact message="Delete this income record?" />
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
