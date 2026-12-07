"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PiggyBank,
  ReceiptText,
  Settings,
  Target,
  Wallet,
} from "lucide-react";
import { logout } from "../login/actions";
import Mascot from "../mascot";
import QuickAdd from "./quick-add";

const GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/transactions", label: "Transactions", icon: ReceiptText },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/budgets", label: "Budgets", icon: Target },
      { href: "/income", label: "Income", icon: Wallet },
    ],
  },
  {
    label: "Planning",
    items: [
      { href: "/commitments", label: "Commitments", icon: CalendarClock },
      { href: "/debts", label: "Debts", icon: CreditCard },
      { href: "/goals", label: "Goals", icon: PiggyBank },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
    ],
  },
  { label: "Insights", items: [{ href: "/reports", label: "Reports", icon: BarChart3 }] },
];

const ALL = [
  ...GROUPS.flatMap((g) => g.items),
  { href: "/settings", label: "Settings", icon: Settings },
];

const TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/transactions", label: "Spend", icon: ReceiptText },
  { href: "/budgets", label: "Budgets", icon: Target },
];

export default function Nav() {
  const path = usePathname() || "";
  const [more, setMore] = useState(false);
  const on = (href: string) => path === href || path.startsWith(`${href}/`);

  useEffect(() => setMore(false), [path]);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [more]);

  const moreActive = ALL.some((l) => on(l.href)) && !TABS.some((t) => on(t.href));

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line/70 bg-surface/75 backdrop-blur-xl md:flex">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-5 pb-4 pt-6">
          <Mascot size={40} />
          <span className="text-xl font-extrabold tracking-tight">Penny</span>
        </Link>
        <div className="px-4">
          <QuickAdd variant="sidebar" />
        </div>
        <nav className="mt-6 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted/80">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} className={`nav-item ${on(href) ? "nav-item-active" : ""}`}>
                    <Icon className="h-[18px] w-[18px]" strokeWidth={on(href) ? 2.4 : 2} />
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="space-y-0.5 border-t border-line/70 p-3">
          <Link href="/settings" className={`nav-item ${on("/settings") ? "nav-item-active" : ""}`}>
            <Settings className="h-[18px] w-[18px]" strokeWidth={on("/settings") ? 2.4 : 2} />
            Settings
          </Link>
          <form action={logout}>
            <button type="submit" className="nav-item w-full text-left">
              <LogOut className="h-[18px] w-[18px]" />
              Log out
            </button>
          </form>
        </div>
      </aside>

      {/* ── Mobile top bar ──────────────────────────────────────────────── */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center border-b border-line/70 bg-bg/85 px-4 backdrop-blur-xl md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Mascot size={34} />
          <span className="text-lg font-extrabold tracking-tight">Penny</span>
        </Link>
      </header>

      {/* ── Mobile bottom tabs ──────────────────────────────────────────── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-bg/92 backdrop-blur-xl safe-bottom md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pb-1 pt-1.5">
          {TABS.slice(0, 2).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`tab ${on(href) ? "tab-active" : ""}`}>
              <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${on(href) ? "bg-primary-soft" : ""}`}>
                <Icon className="h-[21px] w-[21px]" strokeWidth={on(href) ? 2.4 : 2} />
              </span>
              {label}
            </Link>
          ))}
          <div className="-mt-6 flex justify-center">
            <QuickAdd variant="fab" />
          </div>
          <Link href="/budgets" className={`tab ${on("/budgets") ? "tab-active" : ""}`}>
            <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${on("/budgets") ? "bg-primary-soft" : ""}`}>
              <Target className="h-[21px] w-[21px]" strokeWidth={on("/budgets") ? 2.4 : 2} />
            </span>
            Budgets
          </Link>
          <button type="button" onClick={() => setMore(true)} className={`tab ${moreActive || more ? "tab-active" : ""}`}>
            <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${moreActive || more ? "bg-primary-soft" : ""}`}>
              <MoreHorizontal className="h-[21px] w-[21px]" strokeWidth={moreActive ? 2.4 : 2} />
            </span>
            More
          </button>
        </div>
      </nav>

      {/* ── Mobile "More" sheet ─────────────────────────────────────────── */}
      {more && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center md:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setMore(false)} className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] animate-fade-in" />
          <div role="dialog" aria-modal="true" aria-label="More pages" className="relative w-full rounded-t-3xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lift animate-slide-up">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <p className="text-base font-extrabold">Everything else</p>
                <p className="text-xs text-muted">Plan, review and tune your money.</p>
              </div>
              <button type="button" onClick={() => setMore(false)} className="btn btn-ghost btn-sm">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL.filter((l) => l.href !== "/settings").map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={`flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-semibold transition ${on(href) ? "bg-primary-soft text-primary-strong dark:text-primary" : "text-ink hover:bg-surface2"}`}>
                  <Icon className="h-[18px] w-[18px]" />
                  {label}
                </Link>
              ))}
              <Link href="/settings" className={`flex items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-semibold transition ${on("/settings") ? "bg-primary-soft text-primary-strong dark:text-primary" : "text-ink hover:bg-surface2"}`}>
                <Settings className="h-[18px] w-[18px]" /> Settings
              </Link>
            </div>
            <form action={logout} className="mt-2 border-t border-line/80 pt-2">
              <button type="submit" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-semibold text-muted transition hover:bg-danger-soft hover:text-danger">
                <LogOut className="h-[18px] w-[18px]" /> Log out
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
