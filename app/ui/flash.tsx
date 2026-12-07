"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CheckCircle2, X, XCircle } from "lucide-react";

/** Friendly toast for `?ok=` / `?err=` redirects. Cleans the URL without a reload. */
function Toast() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const ok = sp.get("ok");
  const err = sp.get("err");
  const [dismissed, setDismissed] = useState<string | null>(null);
  const key = `${pathname}|${ok ?? ""}|${err ?? ""}`;
  const show = (ok || err) && dismissed !== key;

  useEffect(() => {
    if (!ok && !err) return;
    const t = setTimeout(() => setDismissed(`${pathname}|${ok ?? ""}|${err ?? ""}`), 4800);
    const clean = new URL(window.location.href);
    clean.searchParams.delete("ok");
    clean.searchParams.delete("err");
    const u = setTimeout(() => window.history.replaceState(window.history.state, "", clean.pathname + clean.search + clean.hash), 900);
    return () => {
      clearTimeout(t);
      clearTimeout(u);
    };
  }, [ok, err, pathname]);

  if (!show) return null;
  const bad = !!err;

  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[80] flex justify-center md:inset-x-auto md:right-6 md:top-6 md:justify-end">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-3.5 shadow-lift backdrop-blur animate-toast-in ${
          bad
            ? "border-danger/30 bg-danger-soft/95 text-danger"
            : "border-primary/25 bg-surface/95 text-ink"
        }`}
      >
        {bad ? <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />}
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
          {bad ? decodeURIComponent(err!) : ok === "1" ? "Saved." : decodeURIComponent(ok!)}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(key)}
          aria-label="Dismiss"
          className="-m-1 rounded-lg p-1 text-muted transition hover:bg-surface2 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function Flash() {
  return (
    <Suspense fallback={null}>
      <Toast />
    </Suspense>
  );
}
