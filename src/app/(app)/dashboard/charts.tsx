"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatAmountCents, formatCompactAmountCents } from "@/lib/format";
import type { BalancePoint, CategoryTotal, CategoryTrend, MonthlyFlow } from "@/lib/analytics";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Validated dataviz palette — see the dataviz skill's references/palette.md.
// Charts stay pinned to light mode (see globals.css .viz-root comment), so
// only the light-mode hex values are used here.
const SERIES = {
  blue: "#2a78d6",
  orange: "#eb6834",
  aqua: "#1baf7a",
  yellow: "#eda100",
  other: "#c3c2b7",
};
const SEQUENTIAL = ["#cde2fb", "#86b6ef", "#3987e5", "#1c5cab", "#0d366b"];

// ---------------------------------------------------------------------------
// Income vs expenses trend — two-series line chart.
// ---------------------------------------------------------------------------
const trendConfig = {
  income: { label: "Receitas", color: SERIES.blue },
  expenses: { label: "Despesas", color: SERIES.orange },
} satisfies ChartConfig;

export function TrendLineChart({ data }: { data: MonthlyFlow[] }) {
  return (
    <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
      <LineChart data={data} margin={{ left: 4, right: 4, top: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={52}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatAmountCents(Number(value))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          dataKey="income"
          type="monotone"
          stroke={SERIES.blue}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
        <Line
          dataKey="expenses"
          type="monotone"
          stroke={SERIES.orange}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
      </LineChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Balance over time — single-series area chart.
// ---------------------------------------------------------------------------
const balanceConfig = {
  value: { label: "Saldo", color: SEQUENTIAL[2] },
} satisfies ChartConfig;

export function BalanceAreaChart({ data }: { data: BalancePoint[] }) {
  return (
    <ChartContainer config={balanceConfig} className="aspect-auto h-64 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 4, top: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SEQUENTIAL[2]} stopOpacity={0.15} />
            <stop offset="100%" stopColor={SEQUENTIAL[2]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={52}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatAmountCents(Number(value))} />}
        />
        <Area
          dataKey="value"
          type="monotone"
          stroke={SEQUENTIAL[2]}
          strokeWidth={2}
          fill="url(#balanceFill)"
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Spend by category (current month) — horizontal bars, sequential ramp
// (magnitude comparison: one hue, more-is-darker).
// ---------------------------------------------------------------------------
const categoryConfig = {
  value: { label: "Despesa" },
} satisfies ChartConfig;

export function CategoryBarChart({ data }: { data: CategoryTotal[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem despesas registadas este mês.</p>;
  }
  const maxValue = Math.max(...data.map((d) => d.value));
  const height = Math.max(120, data.length * 34);

  return (
    <ChartContainer config={categoryConfig} className="aspect-auto w-full" style={{ height }}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 32, top: 4, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="label"
          tickLine={false}
          axisLine={false}
          width={110}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent hideLabel formatter={(value) => formatAmountCents(Number(value))} />}
        />
        <Bar dataKey="value" radius={4} maxBarSize={22}>
          {data.map((row) => {
            const ratio = row.value / maxValue;
            const step = Math.min(SEQUENTIAL.length - 1, Math.floor((1 - ratio) * (SEQUENTIAL.length - 1) * 0.999));
            return <Cell key={row.label} fill={SEQUENTIAL[step]} />;
          })}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Category trend (last 6 months) — stacked bars, top categories + "Outras".
// ---------------------------------------------------------------------------
const STACK_COLORS = [SERIES.blue, SERIES.orange, SERIES.aqua, SERIES.yellow];

export function CategoryStackedChart({ trend }: { trend: CategoryTrend }) {
  const { categories, months } = trend;
  const colorFor = (label: string, index: number) =>
    label === "Outras" ? SERIES.other : STACK_COLORS[index % STACK_COLORS.length];

  const config = Object.fromEntries(
    categories.map((c, i) => [c, { label: c, color: colorFor(c, i) }]),
  ) satisfies ChartConfig;

  const data = months.map((m) => ({ label: m.label, ...m.values }));

  if (categories.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem despesas registadas neste período.</p>;
  }

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: 4, right: 4, top: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={52}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip
          cursor={{ fill: "var(--muted)" }}
          content={<ChartTooltipContent formatter={(value) => formatAmountCents(Number(value))} />}
        />
        <ChartLegend content={<ChartLegendContent />} />
        {categories.map((c, i) => (
          <Bar key={c} dataKey={c} stackId="spend" fill={colorFor(c, i)} maxBarSize={28} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// KPI stat tile.
// ---------------------------------------------------------------------------
export function KpiTile({
  label,
  value,
  delta,
}: {
  label: string;
  value: string;
  delta?: { text: string; tone: "good" | "bad" | "neutral" };
}) {
  const toneClass =
    delta?.tone === "good"
      ? "text-emerald-600"
      : delta?.tone === "bad"
        ? "text-red-600"
        : "text-muted-foreground";
  return (
    <Card>
      <CardContent>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
        {delta && <p className={cn("mt-1 text-xs", toneClass)}>{delta.text}</p>}
      </CardContent>
    </Card>
  );
}
