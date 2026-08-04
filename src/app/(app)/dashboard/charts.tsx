"use client";

import type { ComponentProps } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { cn } from "@/lib/utils";

// Validated dataviz palette — see the dataviz skill's references/palette.md.
// These reference the --viz-* custom properties defined in globals.css
// (:root / .dark), so colors switch automatically with the theme toggle —
// same mechanism as every other themed token in the app.
const SERIES = {
  blue: "var(--viz-series-1)",
  orange: "var(--viz-series-2)",
  aqua: "var(--viz-series-3)",
  yellow: "var(--viz-series-4)",
  other: "var(--viz-other)",
};
const SEQUENTIAL = [
  "var(--viz-seq-100)",
  "var(--viz-seq-250)",
  "var(--viz-seq-400)",
  "var(--viz-seq-550)",
  "var(--viz-seq-700)",
];

// Multi-series tooltip row: the `formatter` prop on ChartTooltipContent
// replaces the ENTIRE row (dot + name + value), not just the value — using
// the default value-only formatter on a chart with 2+ series drops the
// series name, leaving an unlabeled number on hover. Use this instead for
// any chart where more than one series can appear in the same tooltip.
// Takes the chart's own config so the human label (e.g. "Receitas") is
// shown instead of the raw dataKey (e.g. "income") whenever they differ.
function multiSeriesTooltipFormatter(
  config: ChartConfig,
): NonNullable<ComponentProps<typeof ChartTooltipContent>["formatter"]> {
  // Not a component — a Recharts tooltip formatter callback that happens to
  // return JSX (per ChartTooltipContent's own formatter prop signature).
  // eslint-disable-next-line react/display-name
  return (value, name, item) => {
    const label = (item.dataKey != null ? config[String(item.dataKey)]?.label : undefined) ?? name;
    return (
      <>
        <div className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: item.color }} />
        <div className="flex flex-1 items-center justify-between gap-4 leading-none">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-mono font-medium text-foreground tabular-nums">
            {formatAmountCents(Number(value))}
          </span>
        </div>
      </>
    );
  };
}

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
        <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip content={<ChartTooltipContent formatter={multiSeriesTooltipFormatter(trendConfig)} />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line
          dataKey="income"
          type="monotone"
          stroke={SERIES.blue}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
        <Line
          dataKey="expenses"
          type="monotone"
          stroke={SERIES.orange}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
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
        <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip
          content={<ChartTooltipContent formatter={(value) => formatAmountCents(Number(value))} />}
        />
        <Area
          dataKey="value"
          type="monotone"
          stroke={SEQUENTIAL[2]}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="url(#balanceFill)"
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Expense trend — single-series area chart (magnitude only, sequential hue).
// ---------------------------------------------------------------------------
const expenseTrendConfig = {
  expenses: { label: "Despesas", color: SEQUENTIAL[2] },
} satisfies ChartConfig;

export function ExpenseTrendChart({ data }: { data: MonthlyFlow[] }) {
  return (
    <ChartContainer config={expenseTrendConfig} className="aspect-auto h-44 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 4, top: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SEQUENTIAL[2]} stopOpacity={0.18} />
            <stop offset="100%" stopColor={SEQUENTIAL[2]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <ChartTooltip content={<ChartTooltipContent formatter={(value) => formatAmountCents(Number(value))} />} />
        <Area
          dataKey="expenses"
          type="monotone"
          stroke={SEQUENTIAL[2]}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="url(#expenseFill)"
          dot={{ r: 3.5, fill: SEQUENTIAL[2], strokeWidth: 0 }}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Category distribution — one thick segmented bar + legend (share of total
// expense this month), matching the imported design's "Distribuição de
// despesas". Sequential ramp: the biggest category is the most saturated.
// ---------------------------------------------------------------------------
export function DistributionBar({ data }: { data: CategoryTotal[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem despesas registadas este mês.</p>;
  }
  const top = [...data].sort((a, b) => b.value - a.value).slice(0, 5);
  const total = top.reduce((sum, d) => sum + d.value, 0) || 1;

  return (
    <div>
      <div className="mb-4 flex h-2.5 gap-[2px]">
        {top.map((row, i) => (
          <div
            key={row.label}
            className="h-full rounded-full"
            style={{ width: `${(row.value / total) * 100}%`, backgroundColor: SEQUENTIAL[SEQUENTIAL.length - 1 - i] }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px]">
        {top.map((row, i) => (
          <span key={row.label} className="flex items-center gap-1.5">
            <span
              className="inline-block size-2 shrink-0 rounded-full"
              style={{ backgroundColor: SEQUENTIAL[SEQUENTIAL.length - 1 - i] }}
            />
            <span className="text-muted-foreground">
              {row.label} — <span className="font-numeric font-medium text-foreground">{formatAmountCents(row.value)}</span>
            </span>
          </span>
        ))}
      </div>
    </div>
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
        <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent formatter={multiSeriesTooltipFormatter(config)} />} />
        <ChartLegend content={<ChartLegendContent />} />
        {categories.map((c, i) => (
          <Bar key={c} dataKey={c} stackId="spend" fill={colorFor(c, i)} maxBarSize={28} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Top 5 categories — single multi-line chart. The validated categorical
// palette only guarantees 4 safe hues (see dataviz skill), so the 5th line
// reuses the 1st line's hue; a dashed stroke on the reused line is the
// secondary (non-color) encoding that keeps the pair distinguishable for
// colorblind readers, on top of the legend and direct hover labels.
// ---------------------------------------------------------------------------
const topCategoryColor = (index: number) => STACK_COLORS[index % STACK_COLORS.length];
const topCategoryDash = (index: number) => (index >= STACK_COLORS.length ? "6 4" : undefined);

export function TopCategoriesLineChart({ trend, limit = 5 }: { trend: CategoryTrend; limit?: number }) {
  const { categories, months } = trend;
  const topCategories = categories.filter((c) => c !== "Outras").slice(0, limit);

  if (topCategories.length === 0) {
    return <p className="text-sm text-muted-foreground">Sem despesas registadas neste período.</p>;
  }

  const config = Object.fromEntries(
    topCategories.map((c, i) => [c, { label: c, color: topCategoryColor(i) }]),
  ) satisfies ChartConfig;

  const data = months.map((m) => {
    const point: Record<string, number | string> = { label: m.label };
    for (const c of topCategories) point[c] = m.values[c] ?? 0;
    return point;
  });

  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <LineChart data={data} margin={{ left: 4, right: 4, top: 4, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--border)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={64}
          tickFormatter={(v) => formatCompactAmountCents(v)}
        />
        <ChartTooltip content={<ChartTooltipContent formatter={multiSeriesTooltipFormatter(config)} />} />
        <ChartLegend content={<ChartLegendContent />} />
        {topCategories.map((c, i) => (
          <Line
            key={c}
            dataKey={c}
            type="monotone"
            stroke={topCategoryColor(i)}
            strokeWidth={2}
            strokeDasharray={topCategoryDash(i)}
            dot={{ r: 3, strokeWidth: 0, fill: topCategoryColor(i) }}
            activeDot={{ r: 5 }}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

// ---------------------------------------------------------------------------
// Hero net worth — the dominant KPI. Big animated figure, month-over-month
// growth badge, and a quiet sparkline of the last 12 months bleeding into
// the card's bottom edge as a "subtle visual accent" rather than a full chart.
// ---------------------------------------------------------------------------
const heroConfig = {
  value: { label: "Saldo", color: SEQUENTIAL[2] },
} satisfies ChartConfig;

export function HeroNetWorth({
  value,
  deltaPct,
  data,
}: {
  value: number;
  deltaPct: number | null;
  data: BalancePoint[];
}) {
  const positive = (deltaPct ?? 0) >= 0;
  return (
    <Card className="relative overflow-hidden py-7">
      <CardContent className="relative z-10 flex flex-col gap-2.5">
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Património líquido
        </p>
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-numeric text-[2.75rem] leading-none font-semibold tracking-tighter text-foreground sm:text-5xl">
            <AnimatedNumber value={value} format={formatAmountCents} />
          </span>
          {deltaPct !== null && Number.isFinite(deltaPct) && (
            <Badge variant={positive ? "success" : "destructive"} className="gap-1">
              {positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {Math.abs(Math.round(deltaPct))}% este mês
            </Badge>
          )}
        </div>
      </CardContent>
      {data.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-90 sm:h-24">
          <ChartContainer config={heroConfig} className="aspect-auto h-full w-full">
            <AreaChart data={data} margin={{ left: 0, right: 0, top: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SEQUENTIAL[2]} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={SEQUENTIAL[2]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                dataKey="value"
                type="monotone"
                stroke={SEQUENTIAL[2]}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="url(#heroFill)"
                isAnimationActive
              />
            </AreaChart>
          </ChartContainer>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Secondary KPI stat tile — compact, deliberately lighter weight than the
// hero net worth card above it.
// ---------------------------------------------------------------------------
export function KpiTile({
  label,
  value,
  delta,
  valueTone,
}: {
  label: string;
  value: string;
  delta?: { text: string; tone: "good" | "bad" | "neutral" };
  // Flags the headline value itself (not just the delta) — e.g. spending
  // ratio at or past 100% needs to read as a warning at a glance, not just
  // via the smaller month-over-month line underneath.
  valueTone?: "good" | "bad" | "neutral";
}) {
  const toneClass =
    delta?.tone === "good"
      ? "text-success"
      : delta?.tone === "bad"
        ? "text-destructive"
        : "text-muted-foreground";
  const valueClass = valueTone === "bad" ? "text-destructive" : "text-foreground";
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <p className={cn("font-numeric mt-1.5 text-xl font-semibold tracking-tight", valueClass)}>{value}</p>
        {delta && <p className={cn("mt-1 text-xs", toneClass)}>{delta.text}</p>}
      </CardContent>
    </Card>
  );
}
