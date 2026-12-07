"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Trash2, X } from "lucide-react";

/**
 * Two-step delete control — no browser confirm dialog, no layout jump.
 * Lives inside the existing <form action={delete...}>.
 */
export default function ConfirmButton({
  label = "Delete",
  message = "Delete this record? This cannot be undone.",
  compact = false,
}: {
  label?: string;
  message?: string;
  compact?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);

  if (pending) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Removing…
      </span>
    );
  }

  if (!armed) {
    return (
      <button
        type="button"
        onClick={() => setArmed(true)}
        title={message}
        aria-label={message}
        className={`inline-flex items-center gap-1.5 rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger ${
          compact ? "p-2" : "px-2.5 py-1.5 text-xs font-semibold"
        }`}
      >
        <Trash2 className="h-4 w-4" />
        {!compact && <span>{label}</span>}
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-xl bg-danger-soft p-1 animate-pop-in" title={message}>
      <button
        type="submit"
        className="inline-flex items-center gap-1 rounded-lg bg-danger px-2 py-1 text-xs font-bold text-white transition hover:brightness-110"
      >
        <Check className="h-3.5 w-3.5" /> Yes
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        autoFocus
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-danger transition hover:bg-danger/10"
      >
        <X className="h-3.5 w-3.5" /> No
      </button>
    </span>
  );
}
