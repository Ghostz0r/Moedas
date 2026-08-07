import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  darkColors,
  darkShadows,
  lightColors,
  lightShadows,
  type ShadowScale,
  type ThemeColors,
} from "../theme";

export type ThemeMode = "system" | "light" | "dark";
const STORAGE_KEY = "moedas.themeMode";

type ThemeContextValue = {
  mode: ThemeMode;
  resolvedMode: "light" | "dark";
  colors: ThemeColors;
  shadows: ShadowScale;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "system",
  resolvedMode: "light",
  colors: lightColors,
  shadows: lightShadows,
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === "light" || stored === "dark" || stored === "system") setModeState(stored);
    });
  }, []);

  function setMode(next: ThemeMode) {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next);
  }

  const resolvedMode: "light" | "dark" = mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedMode,
      colors: resolvedMode === "dark" ? darkColors : lightColors,
      shadows: resolvedMode === "dark" ? darkShadows : lightShadows,
      setMode,
    }),
    [mode, resolvedMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

// Memoized per-theme StyleSheet factory. `factory` must be a stable
// (module-level, not inline-per-render) function for the memoization to
// actually help — usage:
//   const makeStyles = (colors: ThemeColors) => StyleSheet.create({ ... });
//   function Screen() { const styles = useThemedStyles(makeStyles); ... }
export function useThemedStyles<T>(factory: (colors: ThemeColors, shadows: ShadowScale) => T): T {
  const { colors, shadows } = useTheme();
  // factory is expected to be referentially stable (module-level) — see
  // the usage note above — so it's intentionally left out of the deps.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(colors, shadows), [colors, shadows]);
}
