import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { isAppLockEnabled } from "./appLock";

type AppLockContextValue = {
  isLocked: boolean;
  isReady: boolean;
  unlock: () => void;
  refreshEnabled: () => Promise<void>;
};

const AppLockContext = createContext<AppLockContextValue>({
  isLocked: false,
  isReady: false,
  unlock: () => {},
  refreshEnabled: async () => {},
});

// Re-locks whenever the app returns to the foreground from the background
// (not just on cold start) — mirrors the same AppState pattern already
// used in lib/supabase.ts for token auto-refresh.
export function AppLockProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const appState = useRef(AppState.currentState);

  async function refreshEnabled() {
    const value = await isAppLockEnabled();
    setEnabled(value);
    if (value) setIsLocked(true);
  }

  useEffect(() => {
    // Reading SecureStore is inherently async — there's no synchronous,
    // render-time alternative to "check the external lock setting once on
    // mount, then setState when it resolves" (the setState itself is
    // inside the .then callback, not the effect body, matching the rule's
    // own "subscribe to external system, setState in a callback" exception
    // — its static check just can't see through the .then chain here).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshEnabled().then(() => setIsReady(true));

    const subscription = AppState.addEventListener("change", async (nextState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextState === "active") {
        const value = await isAppLockEnabled();
        if (value) setIsLocked(true);
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, []);

  function unlock() {
    setIsLocked(false);
  }

  return (
    <AppLockContext.Provider value={{ isLocked: enabled && isLocked, isReady, unlock, refreshEnabled }}>
      {children}
    </AppLockContext.Provider>
  );
}

export function useAppLock() {
  return useContext(AppLockContext);
}
