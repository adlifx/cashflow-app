import type { ReactNode } from "react";

const TONES: Record<string, string> = {
  primary: "bg-primary-soft text-primary-strong dark:text-primary",
  accent: "bg-accent-soft text-accent",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-surface2 text-muted",
};

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-[1.6rem] font-extrabold leading-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  href,
  className = "",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof TONES;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow">{label}</p>
        {icon && <span className={`grid h-8 w-8 place-items-center rounded-xl ${TONES[tone]}`}>{icon}</span>}
      </div>
      <p className="stat-value mt-2">{value}</p>
      {hint && <p className="mt-1 text-xs leading-relaxed text-muted">{hint}</p>}
    </>
  );
  return href ? (
    <a href={href} className={`card card-pad block transition duration-200 hover:-translate-y-0.5 hover:shadow-lift ${className}`}>
      {body}
    </a>
  ) : (
    <div className={`card card-pad ${className}`}>{body}</div>
  );
}

export function Bar({
  pct,
  tone = "primary",
  className = "",
}: {
  pct: number;
  tone?: "primary" | "accent" | "danger" | "info";
  className?: string;
}) {
  const fill = { primary: "bg-primary", accent: "bg-accent", danger: "bg-danger", info: "bg-info" }[tone];
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-surface2 ${className}`}>
      <div
        className={`h-full rounded-full ${fill} transition-[width] duration-500 ease-out`}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
    </div>
  );
}

export function Empty({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-surface2 text-muted">{icon}</div>}
      <p className="font-bold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-extrabold uppercase tracking-wide text-muted">{children}</h2>
      {action}
    </div>
  );
}
