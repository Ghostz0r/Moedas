import {
  AlertTriangle,
  CalendarClock,
  PiggyBank,
  Receipt,
  Repeat,
  Target,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import type { Insight } from "@/lib/analytics";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ICONS = {
  "trend-down": TrendingDown,
  "trend-up": TrendingUp,
  goal: Target,
  subscription: Repeat,
  bill: CalendarClock,
  "piggy-bank": PiggyBank,
  alert: AlertTriangle,
  receipt: Receipt,
  "wallet-warning": WalletCards,
} as const;

const TONE_CLASS = {
  positive: "bg-success/12 text-success",
  negative: "bg-destructive/10 text-destructive",
  neutral: "bg-primary/10 text-primary",
} as const;

export function InsightsSection({ insights }: { insights: Insight[] }) {
  if (insights.length === 0) return null;

  return (
    <section>
      <h3 className="mb-3.5 flex items-center gap-2">
        Insights financeiros
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-primary">
          {insights.length}
        </span>
      </h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {insights.map((insight) => {
          const Icon = ICONS[insight.icon];
          return (
            <Card key={insight.id} size="sm" className="h-full">
              <CardContent className="flex h-full items-start gap-3">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    TONE_CLASS[insight.tone],
                  )}
                >
                  <Icon className="size-4" strokeWidth={2.25} />
                </span>
                <p className="text-[13px] leading-snug text-foreground">{insight.text}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
