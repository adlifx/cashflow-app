import { Building2, ChevronDown, Landmark, Plus, Save, ShieldCheck, SlidersHorizontal, Wallet } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import SubmitButton from "../ui/submit-button";
import { PageHeader } from "../ui/kit";
import { saveSettings, addAccount, deleteAccount } from "../actions";
import { formatRM } from "@/lib/finance/calc";

export const dynamic = "force-dynamic";
const KIND_EMOJI: Record<string, string> = { bank: "🏦", cash: "💵", e_wallet: "📱", savings: "🐷" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ err?: string; ok?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const [{ data: p }, { data: accs }] = await Promise.all([sb.from("profiles").select("*").single(), sb.from("accounts").select("*").order("created_at")]);
  const totalOpening = (accs ?? []).reduce((s, a) => s + Math.round(Number(a.opening_balance) * 100), 0) / 100;

  const field = (label: string, name: string, v: unknown, hint: string, step = "0.01", min = "0") => (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} type="number" step={step} min={min} required defaultValue={String(v ?? 0)} className="input tabular" />
      <span className="mt-1 block text-[11px] text-muted">{hint}</span>
    </label>
  );

  return (
    <>
      <PageHeader
        eyebrow="Make it yours"
        title="Settings"
        subtitle="Your salary, reserves and cash accounts. These numbers power safe-to-spend and every warning."
      />

      <form action={saveSettings} className="space-y-4">
        <section className="card card-pad">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Wallet className="h-4 w-4" /></span>
            <div>
              <h2 className="text-base font-extrabold">Income</h2>
              <p className="text-xs text-muted">Used to estimate days until payday and how much of your salary goes to debts.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Expected monthly salary (RM)", "expected_salary", p?.expected_salary, "Take-home pay after deductions.")}
            {field("Salary payment day of month", "salary_day", p?.salary_day ?? 25, "1–31. If payday falls on a short month, the last day is used.", "1", "1")}
          </div>
        </section>

        <section className="card card-pad">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-info-soft text-info"><ShieldCheck className="h-4 w-4" /></span>
            <div>
              <h2 className="text-base font-extrabold">Reserves &amp; targets</h2>
              <p className="text-xs text-muted">Safe-to-spend subtracts these so you never spend money that’s already spoken for.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {field("Monthly savings target", "savings_target", p?.savings_target, "What you want to set aside each month.")}
            {field("Minimum emergency reserve", "emergency_reserve", p?.emergency_reserve, "The floor you never want to dip below.")}
            {field("Other reserved funds", "other_reserved", p?.other_reserved, "Rent, school fees or anything earmarked.")}
          </div>
        </section>

        <section className="card card-pad">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><SlidersHorizontal className="h-4 w-4" /></span>
            <div>
              <h2 className="text-base font-extrabold">Budget behaviour</h2>
              <p className="text-xs text-muted">When a category should start warning you.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Warning threshold (% of budget used)", "warn_threshold_pct", p?.warn_threshold_pct ?? 75, "Categories turn amber at this percentage and red once over.", "1", "1")}
          </div>
        </section>

        <div className="flex justify-end">
          <SubmitButton className="btn btn-primary" pendingText="Saving settings…"><Save className="h-4 w-4" /> Save settings</SubmitButton>
        </div>
      </form>

      <section className="card mt-8 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line/80 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Building2 className="h-4 w-4" /></span>
            <div>
              <h2 className="text-base font-extrabold">Accounts</h2>
              <p className="text-xs text-muted">Cash, bank, e-wallet and savings. Credit cards are never counted as cash.</p>
            </div>
          </div>
          <div className="hidden text-right sm:block">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Opening total</p>
            <p className="text-sm font-extrabold tabular">{formatRM(totalOpening)}</p>
          </div>
        </div>

        {(accs ?? []).length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No accounts yet. Add the bank, cash or e-wallet accounts you actually spend from.</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {(accs ?? []).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface2 text-lg">{KIND_EMOJI[a.kind] ?? "🏦"}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.name}</p>
                  <p className="text-xs capitalize text-muted">{String(a.kind).replace("_", " ")}</p>
                </div>
                <span className="text-sm font-bold tabular">{formatRM(Number(a.opening_balance))}</span>
                <form action={deleteAccount}>
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton compact message="Delete this account? Its opening balance will stop counting towards cash." />
                </form>
              </li>
            ))}
          </ul>
        )}

        <details className="disclosure border-t border-line/80" open={(accs ?? []).length === 0}>
          <summary className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-muted">
            <span className="flex items-center gap-2"><Plus className="h-4 w-4" /> Add an account</span>
            <ChevronDown className="chev h-4 w-4" />
          </summary>
          <form action={addAccount} className="grid gap-3 border-t border-line/70 px-5 py-4 sm:grid-cols-4">
            <label className="block"><span className="label">Account name</span><input name="name" required maxLength={60} placeholder="e.g. Maybank" className="input" /></label>
            <label className="block"><span className="label">Kind</span><select name="kind" className="input"><option value="bank">Bank</option><option value="cash">Cash</option><option value="e_wallet">E-wallet</option><option value="savings">Savings</option></select></label>
            <label className="block"><span className="label">Opening balance (RM)</span><input name="opening_balance" type="number" step="0.01" min="0" required placeholder="0.00" className="input tabular" /></label>
            <div className="flex items-end"><SubmitButton className="btn btn-primary w-full" pendingText="Adding…"><Landmark className="h-4 w-4" /> Add account</SubmitButton></div>
            <p className="text-[11px] text-muted sm:col-span-4">Opening balance is what you had when you started using Penny. It is the starting point, not a new income.</p>
          </form>
        </details>
      </section>

      <p className="mt-4 text-center text-[11px] text-muted">Want reports to look better? <a href="/reports" className="font-semibold text-primary hover:underline">See this month’s report</a>.</p>
    </>
  );
}
