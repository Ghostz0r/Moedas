// Ported from src/app/globals.css's "Modern Financial Blue" design system
// (light mode values — the web app's default/primary look). Dark mode's
// tokens exist in the same source file if this ever needs a toggle, but
// aren't wired up here yet — deliberately scoped out for now, see the
// api-mobile plan.

export const colors = {
  background: "#f8fafc",
  foreground: "#0f172a",
  card: "#ffffff",
  cardForeground: "#0f172a",
  primary: "#2a78d6",
  primaryForeground: "#ffffff",
  secondary: "#eef2f7",
  secondaryForeground: "#1e293b",
  muted: "#f1f5f9",
  mutedForeground: "#64748b",
  accent: "#e8f0fc",
  accentForeground: "#14508f",
  success: "#15803d",
  warning: "#b45309",
  destructive: "#dc2626",
  border: "#e5e9f0",
  input: "#e2e8f0",
  // Dataviz — matches the web app's chart palette exactly (same hue for
  // "primary" everywhere, per the design system's own stated principle).
  chart1: "#2a78d6",
  chart2: "#6ba6e8",
  chart3: "#1d5db3",
  chart4: "#93c5fd",
  chart5: "#123a70",
  vizSeries1: "#2a78d6", // receitas
  vizSeries2: "#eb6834", // despesas
  vizSeries3: "#1baf7a",
  vizSeries4: "#eda100",
  vizOther: "#cbd5e1",
} as const;

// --radius: 0.75rem base, with the same multiplier scale as globals.css's
// --radius-sm/md/lg/xl/2xl (1rem == 16px, RN uses raw px).
const REM = 16;
export const radius = {
  sm: Math.round(0.75 * 0.55 * REM), // 7
  md: Math.round(0.75 * 0.75 * REM), // 9
  lg: Math.round(0.75 * REM), // 12
  xl: Math.round(0.75 * 1.3 * REM), // 16
  xxl: Math.round(0.75 * 1.7 * REM), // 20
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

// RN doesn't support CSS box-shadow's multi-layer syntax — approximated as
// a single elevation/shadow each, tuned to read similarly to globals.css's
// --elev-sm/--elev-md (soft, low-opacity, cool-toned).
export const shadows = {
  sm: {
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;

export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;
