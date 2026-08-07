// Ported from src/app/globals.css's "Modern Financial Blue" design system —
// both the light mode values (the web app's default look) and the .dark
// block. `colors` stays as a light-mode alias for screens not yet migrated
// onto ThemeContext/useThemedStyles; new/updated screens should use
// useThemedStyles (src/lib/ThemeContext.tsx) instead of importing `colors`
// directly, so they react to the user's theme choice.

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  success: string;
  warning: string;
  destructive: string;
  border: string;
  input: string;
  overlay: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  vizSeries1: string;
  vizSeries2: string;
  vizSeries3: string;
  vizSeries4: string;
  vizOther: string;
};

export const lightColors: ThemeColors = {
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
  overlay: "rgba(15,23,42,0.45)",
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
};

// From globals.css's `.dark { ... }` block — same token names, dark values.
export const darkColors: ThemeColors = {
  background: "#0a0e17",
  foreground: "#f1f5f9",
  card: "#131926",
  cardForeground: "#f1f5f9",
  primary: "#4c93e8",
  primaryForeground: "#071018",
  secondary: "#1a2130",
  secondaryForeground: "#e2e8f0",
  muted: "#161d2b",
  mutedForeground: "#8fa0b8",
  accent: "#17243a",
  accentForeground: "#8ec0f5",
  success: "#34c496",
  warning: "#f0ac2e",
  destructive: "#f87171",
  border: "rgba(203,213,225,0.11)",
  input: "rgba(241,245,249,0.1)",
  overlay: "rgba(0,0,0,0.6)",
  chart1: "#4c93e8",
  chart2: "#7cb3ee",
  chart3: "#2a6fc4",
  chart4: "#a9cef4",
  chart5: "#cfe4fb",
  vizSeries1: "#4c93e8",
  vizSeries2: "#ef8256",
  vizSeries3: "#34c496",
  vizSeries4: "#f0ac2e",
  vizOther: "#475569",
};

// Light-mode alias, kept for screens not yet migrated onto ThemeContext.
export const colors = lightColors;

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
// --elev-sm/--elev-md. Dark mode needs visibly stronger opacity since a
// near-black shadow barely reads against an already-dark card/background.
export type ShadowStyle = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};
export type ShadowScale = { sm: ShadowStyle; md: ShadowStyle };

export const lightShadows: ShadowScale = {
  sm: { shadowColor: "#0f172a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 2, elevation: 1 },
  md: { shadowColor: "#0f172a", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 4 },
};

export const darkShadows: ShadowScale = {
  sm: { shadowColor: "#000000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 1 },
  md: { shadowColor: "#000000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 18, elevation: 4 },
};

export const shadows = lightShadows;

export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

// Consistent text presets so screens stop hand-picking fontSize/lineHeight
// ad hoc. `color` is deliberately omitted — callers pair these with a
// themed color (e.g. `{...typography.h1, color: colors.foreground}`).
export const typography = {
  display: { fontFamily: fontFamily.bold, fontSize: 34, lineHeight: 40 },
  h1: { fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 30 },
  h2: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 21 },
  bodyMedium: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16 },
  kicker: { fontFamily: fontFamily.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: "uppercase" as const },
} as const;
