import { Suspense } from "react";
import { Paperclip, ReceiptText } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import ConfirmButton from "../ui/confirm";
import QuickAdd from "../ui/quick-add";
import TxFilters from "../ui/tx-filters";
import { Empty, PageHeader } from "../ui/kit";
import { deleteExpense } from "../actions";
import { CATEGORIES, CATEGORY_EMOJI, METHOD_LABEL, QUICK } from "@/lib/categories";
import { formatRM } from "@/lib/finance/calc";
import { klNow, klYmd, ymd } from "@/lib/kl";

export const dynamic = "force-dynamic";
type SP = { q?: string; cat?: string; sort?: string; d?: string; c?: string; e?: string; err?: string };
const catName = (k: string) => CATEGORIES.find((c) => c[0] === k)?.[1] ?? k;
const cents = (n: unknown) => Math.round(Number(n) * 100);

function dayLabel(day: string, today: string, yesterday: string) {
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "short" });
}

function Row({ r, receipt }: { r: any; receipt?: string }) {
  const time = new Date(r.spent_at).toLocaleTimeString("en-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", minute: "2-digit" });
  return (
    <li className="list-row">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface2 text-lg">
        {CATEGORY_EMOJI[r.category] ?? "✨"}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">{r.description}</p>
          {!r.is_essential && <span className="badge badge-warn shrink-0">non-essential</span>}
        </div>
        <p className="truncate text-xs text-muted">
          {time} · {catName(r.category)} · {METHOD_LABEL[r.payment_method] ?? String(r.payment_method).replace("_", " ")}
          {r.merchant ? ` · ${r.merchant}` : ""}
          {receipt && (
            <>
              {" · "}
              <a href={receipt} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline">
                <Paperclip className="h-3 w-3" /> receipt
              </a>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <span className="text-sm font-bold tabular">−{formatRM(Number(r.amount))}</span>
        <form action={deleteExpense}>
          <input type="hidden" name="id" value={r.id} />
          <ConfirmButton compact message="Delete this expense? This cannot be undone." />
        </form>
      </div>
    </li>
  );
}

export default async function Transactions({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  let q = sb.from("expenses").select("*").limit(200);
  if (sp.q) q = q.or(`description.ilike.%${sp.q.replace(/[%,()]/g, "")}%,merchant.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  if (sp.cat) q = q.eq("category", sp.cat);
  const sort = sp.sort ?? "date_desc";
  q = sort === "amount_desc" ? q.order("amount", { ascending: false }) : sort === "date_asc" ? q.order("spent_at", { ascending: true }) : q.order("spent_at", { ascending: false });
  const { data } = await q;
  const rows = data ?? [];
  const paths = rows.map((r) => r.receipt_path).filter(Boolean) as string[];
  const signed: Record<string, string> = {};
  if (paths.length) {
    const { data: s } = await sb.storage.from("receipts").createSignedUrls(paths, 3600);
    (s ?? []).forEach((x) => { if (x.path && x.signedUrl) signed[x.path] = x.signedUrl; });
  }
  const total = rows.reduce((s, r) => s + cents(r.amount), 0) / 100;
  const todayStr = ymd(klNow());
  const yesterday = ymd(new Date(Date.now() - 86400000));

  const grouped = sort !== "amount_desc";
  const groups: { day: string; items: typeof rows; total: number }[] = [];
  if (grouped) {
    for (const r of rows) {
      const day = klYmd(r.spent_at);
      const last = groups[groups.length - 1];
      if (last && last.day === day) {
        last.items.push(r);
        last.total = (cents(last.total) + cents(r.amount)) / 100;
      } else {
        groups.push({ day, items: [r], total: Number(r.amount) });
      }
    }
  }

  const filtered = !!(sp.q || sp.cat);

  return (
    <>
      <PageHeader
        eyebrow="Money out"
        title="Transactions"
        subtitle="Every ringgit you spend, searchable and tagged. Tap the + to log one in seconds."
        actions={<QuickAdd label="Add expense" />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-bold uppercase tracking-wide text-muted">Quick log</span>
        {QUICK.map((b) => (
          <QuickAdd key={b.label} variant="chip" label={b.label} defaults={{ d: b.d, c: b.c, e: b.e }} />
        ))}
      </div>

      <Suspense fallback={<div className="card card-pad h-24" />}>
        <TxFilters q={sp.q} cat={sp.cat} sort={sort} />
      </Suspense>

      <div className="mb-2 mt-4 flex items-center justify-between gap-2 px-1">
        <p className="text-sm font-semibold text-muted">
          {rows.length} record{rows.length === 1 ? "" : "s"}{filtered ? " found" : ""}
        </p>
        <p className="text-sm font-bold tabular">{formatRM(total)}</p>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <Empty icon={<ReceiptText className="h-5 w-5" />} title={filtered ? "Nothing matches those filters" : "No expenses yet"}>
            {filtered ? "Try a different search or clear the category filter." : "Use the quick buttons above, or tap + to record your first expense."}
          </Empty>
        </div>
      ) : !grouped ? (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line/80 bg-surface2/50 px-4 py-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Highest amount first</p>
            <p className="text-xs font-bold tabular text-muted">{formatRM(total)}</p>
          </div>
          <ul className="divide-y divide-line/70">
            {rows.map((r) => <Row key={r.id} r={r} receipt={r.receipt_path ? signed[r.receipt_path] : undefined} />)}
          </ul>
        </section>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => (
            <section key={g.day} className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/80 bg-surface2/50 px-4 py-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">{dayLabel(g.day, todayStr, yesterday)}</p>
                <p className="text-xs font-bold tabular text-muted">{formatRM(g.total)}</p>
              </div>
              <ul className="divide-y divide-line/70">
                {g.items.map((r) => <Row key={r.id} r={r} receipt={r.receipt_path ? signed[r.receipt_path] : undefined} />)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
