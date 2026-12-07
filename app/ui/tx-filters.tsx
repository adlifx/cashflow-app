"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";

const SORTS: [string, string][] = [
  ["date_desc", "Newest first"],
  ["date_asc", "Oldest first"],
  ["amount_desc", "Highest amount"],
];

/** Instant-feeling filters: debounced search + shrinking pending indicator, no full reload. */
export default function TxFilters({ q: initialQ = "", cat: initialCat = "", sort: initialSort = "date_desc" }: { q?: string; cat?: string; sort?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(initialQ);
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  const apply = (nextQ: string, nextCat: string, nextSort: string) => {
    const params = new URLSearchParams(sp.toString());
    params.delete("err");
    if (nextQ.trim()) params.set("q", nextQ.trim()); else params.delete("q");
    if (nextCat) params.set("cat", nextCat); else params.delete("cat");
    if (nextSort && nextSort !== "date_desc") params.set("sort", nextSort); else params.delete("sort");
    const qs = params.toString();
    if (qs === sp.toString()) return; // nothing changed (also avoids Strict Mode re-running the debounce)
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => apply(q, initialCat, initialSort), 320);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = !!initialQ || !!initialCat || initialSort !== "date_desc";

  return (
    <div className="card card-pad">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search description or merchant…"
            aria-label="Search transactions"
            className="input pl-10 pr-10"
          />
          {pending && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />}
          {!pending && q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-surface2 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <select value={initialCat} onChange={(e) => apply(q, e.target.value, initialSort)} aria-label="Category" className="input sm:w-48">
          <option value="">All categories</option>
          {CATEGORIES.map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={initialSort} onChange={(e) => apply(q, initialCat, e.target.value)} aria-label="Sort" className="input sm:w-44">
          {SORTS.map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        {active && (
          <button type="button" onClick={() => { setQ(""); apply("", "", "date_desc"); }} className="btn btn-ghost">
            Reset
          </button>
        )}
      </div>
      <p className={`mt-2 text-xs transition-opacity ${pending ? "opacity-100 text-primary" : "opacity-0"}`}>Updating results…</p>
    </div>
  );
}
