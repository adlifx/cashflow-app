"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { authAction } from "./actions";
import Mascot from "../mascot";

export default function Login() {
  const [state, action, pending] = useActionState(authAction, undefined);
  const [show, setShow] = useState(false);

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden p-4 sm:p-8">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />

      <div className="relative grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
        <section className="hidden lg:block">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs font-bold text-muted backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> Manual entry, no bank linking
          </div>
          <h1 className="text-balance text-5xl font-extrabold leading-[1.05] tracking-tight">
            Make your salary<br />last until <span className="text-primary">payday</span>.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
            Penny turns your cash, bills and budgets into one clear number: how much you can safely spend today.
          </p>
          <ul className="mt-8 space-y-3 text-sm">
            {[
              { icon: <ShieldCheck className="h-4 w-4" />, text: "Safe-to-spend after bills, savings and reserves" },
              { icon: <TrendingUp className="h-4 w-4" />, text: "Budgets that warn you before you overspend" },
              { icon: <Sparkles className="h-4 w-4" />, text: "Monthly reports with suggestions, not lectures" },
            ].map((f) => (
              <li key={f.text} className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary">{f.icon}</span>
                <span className="font-medium text-muted">{f.text}</span>
              </li>
            ))}
          </ul>
          <div className="mt-10 flex items-center gap-3 text-xs text-muted">
            <Mascot size={54} />
            <p className="max-w-[14rem] leading-relaxed">Penny keeps the boring parts of money organised so you can get on with your day.</p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
            <Mascot size={44} />
            <span className="text-2xl font-extrabold tracking-tight">Penny</span>
          </div>

          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">Welcome back</h2>
            <p className="mt-1 text-sm text-muted">Log in, or create an account in the same place.</p>

            <form action={action} className="mt-6 space-y-4">
              <label className="block">
                <span className="label">Email</span>
                <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
              </label>
              <label className="block">
                <span className="label">Password</span>
                <div className="relative">
                  <input
                    name="password"
                    type={show ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    placeholder="At least 8 characters"
                    className="input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted transition hover:bg-surface2 hover:text-ink"
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {state?.error && (
                <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">
                  {state.error}
                </p>
              )}

              <button name="mode" value="login" disabled={pending} className="btn btn-primary w-full !py-3">
                {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Please wait…</> : <>Log in <ArrowRight className="h-4 w-4" /></>}
              </button>
              <button name="mode" value="signup" disabled={pending} className="btn btn-ghost w-full !py-3">
                Create account
              </button>
            </form>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
              Your data stays in your own account. Penny only uses the public Supabase key and never asks for bank credentials.
            </p>
          </div>

          <p className="mt-4 text-center text-xs text-muted">
            Built for MYR · Malaysia time · Works on phone and desktop
          </p>
        </section>
      </div>
    </main>
  );
}
