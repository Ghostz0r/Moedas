import type { CSSProperties } from "react";
import {
  Banknote,
  Car,
  Circle,
  GraduationCap,
  HeartPulse,
  Home,
  Popcorn,
  Receipt,
  Repeat,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "Alimentação": UtensilsCrossed,
  "Habitação": Home,
  "Transporte": Car,
  "Saúde": HeartPulse,
  "Educação": GraduationCap,
  "Lazer": Popcorn,
  "Compras": ShoppingBag,
  "Subscrições": Repeat,
  "Outras Despesas": Receipt,
  "Salário": Banknote,
  "Outros Rendimentos": TrendingUp,
};

export function CategoryIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = (name && ICONS[name]) || Circle;
  return <Icon className={className} strokeWidth={2} aria-hidden="true" />;
}

// Category badge tint — cycles the 4 validated categorical hues (see the
// dataviz skill) across however many categories exist. Reusing a hue across
// >4 categories is fine here: the icon shape + adjacent text label already
// carry the real identity, this tint is just a scanability aid, not the
// sole encoding of "which category is this" the way a chart legend would be.
const CATEGORY_ORDER = Object.keys(ICONS);
const CATEGORY_COLOR_VARS = [
  "var(--viz-series-1)",
  "var(--viz-series-2)",
  "var(--viz-series-3)",
  "var(--viz-series-4)",
];

export function categoryBadgeStyle(name: string | null | undefined): CSSProperties | undefined {
  if (!name) return undefined;
  const idx = CATEGORY_ORDER.indexOf(name);
  const color = CATEGORY_COLOR_VARS[(idx < 0 ? 0 : idx) % CATEGORY_COLOR_VARS.length];
  return {
    backgroundColor: `color-mix(in oklch, ${color} 16%, transparent)`,
    color,
  };
}
