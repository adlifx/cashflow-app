"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFormStatus } from "react-dom";
import { ChevronDown, Plus, X } from "lucide-react";
import { addExpense } from "../actions";
import { CATEGORIES, METHODS, QUICK } from "@/lib/categories";
import { klDateTimeLocal } from "@/lib/kl";
import SubmitButton from "./submit-button";

type Props = {
  variant?: "button" | "sidebar" | "fab" | "icon" | "hero" | "chip";
  label?: string;
  defaults?: { d?: string; c?: string; e?: number };
};

/** Watches the real form status and closes the sheet once the action settles. */
function DoneWatcher({ onDone }: { onDone: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    if (pending) was.current = true;
    else if (was.current) {
      was.current = false;
      onDone();
    }
  }, [pending, onDone]);
  return null;
}

export default function QuickAdd({ variant = "button", label = "Add expense", defaults }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [desc, setDesc] = useState("");
  const [cat, setCat] = useState("food");
  const [essential, setEssential] = useState(true);
  const [when, setWhen] = useState("");
  const descRef = useRef<HTMLInputElement>(null);
  const lastPath = useRef(typeof window !== "undefined" ? window.location.pathname : "");

  useEffect(() => setMounted(true), []);

  const openSheet = useCallback(() => {
    setRequestId(crypto.randomUUID());
    setDesc(defaults?.d ?? "");
    setCat(defaults?.c ?? "food");
    setEssential(defaults?.e !== 0);
    setWhen(klDateTimeLocal());
    setOpen(true);
  }, [defaults?.c, defaults?.d, defaults?.e]);

  const close = useCallback(() => {
    setOpen(false);
    lastPath.current = window.location.pathname;
  }, []);

  // Close after a successful redirect even when the route stays the same.
  useEffect(() => {
    if (!open) return;
    const onNav = () => {
      if (window.location.pathname !== lastPath.current) close();
    };
    window.addEventListener("popstate", onNav);
    return () => window.removeEventListener("popstate", onNav);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => descRef.current?.focus({ preventScroll: true }), 120);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, close]);

  const trigger =
    variant === "fab" ? (
      <button
        type="button"
        onClick={openSheet}
        aria-label="Add expense"
        className="flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-bg bg-primary text-white shadow-glow transition active:scale-95"
      >
        <Plus className="h-7 w-7" />
      </button>
    ) : variant === "icon" ? (
      <button type="button" onClick={openSheet} aria-label="Add expense" className="btn btn-primary h-10 w-10 !p-0">
        <Plus className="h-5 w-5" />
      </button>
    ) : variant === "chip" ? (
      <button type="button" onClick={openSheet} className="chip">
        {label}
      </button>
    ) : variant === "hero" ? (
      <button
        type="button"
        onClick={openSheet}
        className="btn bg-white text-primary-strong shadow-lg hover:bg-white/90"
      >
        <Plus className="h-4 w-4" />
        {label}
      </button>
    ) : (
      <button
        type="button"
        onClick={openSheet}
        className={variant === "sidebar" ? "btn btn-primary w-full" : "btn btn-primary"}
      >
        <Plus className="h-4 w-4" />
        {label}
      </button>
    );

  return (
    <>
      {trigger}
      {mounted && open
        ? createPortal(
            <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] animate-fade-in"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="quick-add-title"
                className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-lift animate-slide-up sm:rounded-3xl sm:animate-pop-in"
              >
                <div className="flex items-start justify-between gap-4 border-b border-line/80 px-5 py-4">
                  <div>
                    <h2 id="quick-add-title" className="text-lg font-extrabold">
                      Log an expense
                    </h2>
                    <p className="text-xs text-muted">Takes a few seconds. Only cash, bank and e-wallet spending counts.</p>
                  </div>
                  <button type="button" onClick={close} aria-label="Close" className="rounded-xl p-2 text-muted transition hover:bg-surface2 hover:text-ink">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form action={addExpense} className="flex min-h-0 flex-1 flex-col">
                  <DoneWatcher onDone={close} />
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                    <input type="hidden" name="request_id" value={requestId} />
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK.map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => {
                            setDesc(q.d);
                            setCat(q.c);
                            setEssential(q.e !== 0);
                          }}
                          className={`chip ${desc === q.d ? "border-primary/40 bg-primary-soft text-primary-strong dark:text-primary" : ""}`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-5">
                      <label className="block sm:col-span-3">
                        <span className="label">Amount</span>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-bold text-muted">RM</span>
                          <input
                            name="amount"
                            required
                            type="number"
                            step="0.01"
                            min="0.01"
                            inputMode="decimal"
                            placeholder="0.00"
                            className="input !py-3 pl-11 text-xl font-extrabold tabular"
                            autoComplete="off"
                          />
                        </div>
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="label">Category</span>
                        <select name="category" value={cat} onChange={(e) => setCat(e.target.value)} className="input">
                          {CATEGORIES.map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block">
                      <span className="label">What was it for?</span>
                      <input
                        ref={descRef}
                        name="description"
                        required
                        maxLength={120}
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        placeholder="e.g. Nasi lemak with friends"
                        className="input"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="label">Paid with</span>
                        <select name="payment_method" defaultValue="debit_card" className="input">
                          {METHODS.map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="label">When</span>
                        <input name="spent" type="datetime-local" required defaultValue={when || undefined} className="input" />
                      </label>
                    </div>

                    <label className="flex items-center gap-3 rounded-xl bg-surface2/70 px-3.5 py-3">
                      <input
                        type="checkbox"
                        name="essential"
                        checked={essential}
                        onChange={(e) => setEssential(e.target.checked)}
                        className="h-4 w-4 rounded border-line accent-[rgb(var(--primary))]"
                      />
                      <span className="text-sm font-semibold">Essential spending</span>
                      <span className="ml-auto text-[11px] text-muted">Bills, food, transport…</span>
                    </label>

                    <details className="disclosure rounded-2xl border border-line/80 bg-surface2/40 px-3.5">
                      <summary className="flex items-center justify-between py-3 text-sm font-semibold text-muted">
                        More details
                        <ChevronDown className="chev h-4 w-4" />
                      </summary>
                      <div className="space-y-3 pb-4">
                        <label className="block">
                          <span className="label">Merchant (optional)</span>
                          <input name="merchant" maxLength={80} placeholder="Shop or restaurant" className="input" />
                        </label>
                        <label className="block">
                          <span className="label">Notes (optional)</span>
                          <input name="notes" maxLength={300} placeholder="Anything to remember" className="input" />
                        </label>
                        <label className="block">
                          <span className="label">Receipt (optional)</span>
                          <input name="receipt" type="file" accept="image/jpeg,image/png,image/webp" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-primary" />
                          <span className="mt-1 block text-[11px] text-muted">JPG, PNG or WebP up to 3 MB.</span>
                        </label>
                        <label className="flex items-center gap-3 text-sm font-semibold">
                          <input type="checkbox" name="recurring" className="h-4 w-4 rounded border-line accent-[rgb(var(--primary))]" />
                          Recurring expense
                        </label>
                      </div>
                    </details>
                  </div>

                  <div className="flex gap-2 border-t border-line/80 bg-surface px-5 py-4">
                    <button type="button" onClick={close} className="btn btn-ghost flex-1">
                      Cancel
                    </button>
                    <SubmitButton className="btn btn-primary flex-[2]" pendingText="Saving expense…">
                      <Plus className="h-4 w-4" /> Save expense
                    </SubmitButton>
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
