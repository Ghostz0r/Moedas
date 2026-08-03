"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

// The server can't know the persisted theme, so the toggle's "selected"
// highlight has to wait for the client to mount before it's trustworthy —
// useSyncExternalStore gives that without an effect+setState render cascade.
function useMounted() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const options = [
    { value: "dark", label: "Escuro" },
    { value: "light", label: "Claro" },
  ] as const;

  return (
    <div className="inline-flex overflow-hidden rounded-md border border-border text-xs">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => setTheme(opt.value)}
          className={cn(
            "px-2.5 py-1.5 transition-colors",
            mounted && theme === opt.value
              ? "text-primary shadow-[inset_0_0_0_1px_var(--primary)]"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
