import { ChevronDown, PiggyBank, Plus, Sparkles, Target, TrendingUp } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import SubmitButton from "../ui/submit-button";
import { Bar, Empty, PageHeader, Stat } from "../ui/kit";
import { addGoal, deleteGoal, contribute } from "../goal-actions";
import { formatRM } from "@/lib/finance/calc";
import { klNow, ymd } from "@/lib/kl";

export const dynamic = "force-dynamic";
const cents = (n: unknown) => Math.round(Number(n) * 100);

export default async function Goals({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const [{ data: goals }, { data: cons }] = await Promise.all([sb.from("savings_goals").select("*").order("created_at"), sb.from("savings_contributions").select("goal_id, amount")]);
  const today = klNow(), todayStr = ymd(today);
  const savedFor = (id: string) => (cons ?? []).filter((c) => c.goal_id === id).reduce((s, c) => s + cents(c.amount), 0) / 100;
  const totalSaved = (goals ?? []).reduce((s, g) => s + cents(savedFor(g.id)), 0) / 100;
  const totalTarget = (goals ?? []).reduce((s, g) => s + cents(g.target_amount), 0) / 100;
  const reached = (goals ?? []).filter((g) => savedFor(g.id) >= Number(g.target_amount)).length;

  return (
    <>
      <PageHeader
        eyebrow="Build a buffer"
        title="Savings goals"
        subtitle="Money you set aside for later. Contributions are allocations of your own cash — not expenses, not new income."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Total saved" value={formatRM(totalSaved)} tone="primary" icon={<PiggyBank className="h-4 w-4" />} hint={`${(goals ?? []).length} goals`} />
        <Stat label="Combined target" value={formatRM(totalTarget)} tone="info" icon={<Target className="h-4 w-4" />} hint={totalTarget > 0 ? `${Math.round((totalSaved / totalTarget) * 100)}% funded` : "Set your first goal"} />
        <Stat className="col-span-2 sm:col-span-1" label="Reached" value={String(reached)} tone="accent" icon={<Sparkles className="h-4 w-4" />} hint="Goals completed" />
      </div>

      <details className="disclosure card mb-4" open={(goals ?? []).length === 0}>
        <summary className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary"><Plus className="h-4 w-4" /></span>
            <span>
              <span className="block text-sm font-extrabold">Add a goal</span>
              <span className="block text-xs text-muted">Emergency fund, travel, a new laptop — anything.</span>
            </span>
          </span>
          <ChevronDown className="chev h-4 w-4 shrink-0 text-muted" />
        </summary>
        <form action={addGoal} className="grid gap-3 border-t border-line/80 px-5 py-5 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="label">Goal name</span><input name="name" required maxLength={80} placeholder="e.g. Emergency fund" className="input" /></label>
          <label className="block"><span className="label">Target amount (RM)</span><input name="target_amount" type="number" step="0.01" min="0.01" required placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Target date (optional)</span><input name="target_date" type="date" className="input" /></label>
          <label className="block"><span className="label">Planned monthly contribution (RM)</span><input name="monthly_contribution" type="number" step="0.01" min="0" placeholder="0.00" className="input tabular" /></label>
          <label className="block"><span className="label">Notes (optional)</span><input name="notes" maxLength={300} placeholder="Anything to remember" className="input" /></label>
          <div className="sm:col-span-2"><SubmitButton className="btn btn-primary w-full" pendingText="Adding goal…"><Plus className="h-4 w-4" /> Add goal</SubmitButton></div>
        </form>
      </details>

      {(goals ?? []).length === 0 ? (
        <div className="card">
          <Empty icon={<PiggyBank className="h-5 w-5" />} title="No goals yet">
            Start with an emergency fund — even a small monthly amount adds up.
          </Empty>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(goals ?? []).map((g) => {
            const saved = savedFor(g.id);
            const target = Number(g.target_amount), pct = target > 0 ? Math.min(100, Math.max(0, (saved / target) * 100)) : 0;
            const done = saved >= target;
            let need = "";
            if (done) need = "Goal reached — nice work!";
            else if (g.target_date) {
              const td = new Date(`${g.target_date}T00:00:00`);
              const months = Math.max(1, (td.getFullYear() - today.getFullYear()) * 12 + td.getMonth() - today.getMonth());
              need = g.target_date < todayStr ? "Target date has passed." : `About ${formatRM(Math.ceil(((target - saved) / months) * 100) / 100)} a month to reach it by ${g.target_date}.`;
            } else if (Number(g.monthly_contribution) > 0) need = `At ${formatRM(Number(g.monthly_contribution))} a month, about ${Math.ceil((target - saved) / Number(g.monthly_contribution))} months to go.`;
            return (
              <section key={g.id} className={`card p-5 ${done ? "border-primary/30" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-base font-extrabold">{g.name}</h2>
                      {done && <span className="badge badge-ok">done</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{need}</p>
                  </div>
                  <form action={deleteGoal}>
                    <input type="hidden" name="id" value={g.id} />
                    <ConfirmButton compact message="Delete this goal and its contributions?" />
                  </form>
                </div>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className="text-2xl font-extrabold tabular">{formatRM(saved)}</p>
                  <p className="text-sm font-semibold text-muted tabular">of {formatRM(target)} · {Math.round(pct)}%</p>
                </div>
                <Bar pct={pct} tone={done ? "primary" : "primary"} className="mt-2.5 h-2.5" />

                <form action={contribute} className="mt-4 rounded-2xl bg-surface2/60 p-3">
                  <input type="hidden" name="goal_id" value={g.id} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Amount (RM)" defaultValue={Number(g.monthly_contribution) > 0 ? Number(g.monthly_contribution) : undefined} aria-label="Contribution amount" className="input tabular" />
                    <select name="kind" aria-label="Contribution type" className="input"><option value="add">Add to goal</option><option value="withdraw">Withdraw</option></select>
                    <input name="contributed_on" type="date" required defaultValue={todayStr} aria-label="Date" className="input" />
                    <SubmitButton className="btn btn-primary" pendingText="Recording…"><TrendingUp className="h-4 w-4" /> Record</SubmitButton>
                  </div>
                </form>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
