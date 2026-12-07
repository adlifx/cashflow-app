"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface ChartsData {
  daily: { day: number; amount: number }[];
  months: { m: string; income: number; expenses: number; debt: number; savings: number }[];
  categories: { name: string; value: number }[];
  fixedVar: { name: string; value: number }[];
}

const C = {
  primary: "#109469",
  info: "#2f7dcd",
  danger: "#cd3d3d",
  accent: "#d69a26",
  violet: "#8b5cf6",
  orange: "#f97316",
  teal: "#14b8a6",
  slate: "#64748b",
};
const COLORS = [C.primary, C.info, C.accent, C.danger, C.violet, C.teal, C.orange, C.slate];
const rm = (v: unknown) => `RM ${Number(v).toFixed(2)}`;
const axis = { tick: { fill: "#94a3b8", fontSize: 11 }, axisLine: false, tickLine: false } as const;
const grid = <CartesianGrid strokeDasharray="3 6" stroke="#94a3b8" opacity={0.18} vertical={false} />;

function Tip({ active, payload, label }: { active?: boolean; payload?: any[]; label?: any }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 text-xs shadow-lift backdrop-blur">
      <p className="mb-1 font-bold">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-1.5 text-muted">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span className="font-medium text-ink">{p.name}</span>
          <span className="ml-auto pl-3 tabular">{rm(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

function Box({ title, subtitle, children, empty }: { title: string; subtitle?: string; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="card min-w-0 p-5 print:break-inside-avoid">
      <div className="mb-4">
        <h3 className="text-sm font-extrabold">{title}</h3>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      {empty ? <p className="py-14 text-center text-sm text-muted">Nothing to show for this month yet.</p> : <div className="h-56 min-w-0">{children}</div>}
    </div>
  );
}

export default function Charts({ daily, months, categories, fixedVar }: ChartsData) {
  const hasSpend = daily.some((d) => d.amount > 0);
  const avg = daily.length ? daily.reduce((s, d) => s + d.amount, 0) / daily.length : 0;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Box title="Daily spending" subtitle={`Average ${rm(avg)} per day this month`} empty={!hasSpend}>
        <ResponsiveContainer>
          <BarChart data={daily} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
            {grid}
            <XAxis dataKey="day" {...axis} ticks={[1, 5, 10, 15, 20, 25, 31]} interval={0} />
            <YAxis {...axis} width={54} />
            <Tooltip content={<Tip />} cursor={{ fill: "#94a3b8", opacity: 0.08 }} />
            <ReferenceLine y={avg} stroke={C.accent} strokeDasharray="5 5" strokeWidth={1.5} />
            <Bar dataKey="amount" name="Spent" fill={C.primary} radius={[5, 5, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </Box>

      <Box title="Income vs expenses" subtitle="Last six months">
        <ResponsiveContainer>
          <BarChart data={months} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
            {grid}
            <XAxis dataKey="m" {...axis} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis {...axis} width={54} />
            <Tooltip content={<Tip />} cursor={{ fill: "#94a3b8", opacity: 0.08 }} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
            <Bar dataKey="income" name="Income" fill={C.info} radius={[5, 5, 0, 0]} maxBarSize={18} />
            <Bar dataKey="expenses" name="Expenses" fill={C.danger} radius={[5, 5, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </Box>

      <Box title="Spending by category" subtitle="Where the money went" empty={categories.length === 0}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={categories} dataKey="value" nameKey="name" innerRadius={45} outerRadius={82} paddingAngle={2} cornerRadius={6} stroke="none">
              {categories.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip content={<Tip />} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
      </Box>

      <Box title="Debt balance" subtitle="Falling is good news">
        <ResponsiveContainer>
          <AreaChart data={months} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="debtFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.orange} stopOpacity={0.3} />
                <stop offset="100%" stopColor={C.orange} stopOpacity={0} />
              </linearGradient>
            </defs>
            {grid}
            <XAxis dataKey="m" {...axis} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis {...axis} width={54} />
            <Tooltip content={<Tip />} />
            <Area type="monotone" dataKey="debt" name="Outstanding debt" stroke={C.orange} strokeWidth={2.5} fill="url(#debtFill)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </Box>

      <Box title="Savings progress" subtitle="Cumulative amount saved">
        <ResponsiveContainer>
          <AreaChart data={months} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.primary} stopOpacity={0.32} />
                <stop offset="100%" stopColor={C.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            {grid}
            <XAxis dataKey="m" {...axis} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis {...axis} width={54} />
            <Tooltip content={<Tip />} />
            <Area type="monotone" dataKey="savings" name="Saved" stroke={C.primary} strokeWidth={2.5} fill="url(#savingsFill)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </Box>

      <Box title="Fixed vs variable" subtitle="How much is locked in" empty={fixedVar.every((f) => f.value === 0)}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={fixedVar} dataKey="value" nameKey="name" innerRadius={45} outerRadius={82} paddingAngle={2} cornerRadius={6} stroke="none">
              {fixedVar.map((_, i) => <Cell key={i} fill={[C.violet, C.teal][i % 2]} />)}
            </Pie>
            <Tooltip content={<Tip />} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
      </Box>
    </div>
  );
}
