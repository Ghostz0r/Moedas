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
