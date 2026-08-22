"use client";

import { useState, useTransition } from "react";
import { runServerAction } from "@/lib/runServerAction";

// Generalizes the useTransition + inline-error pattern used across the app
// for forms that call a server action directly and want an inline error
// message + pending state instead of falling through to the nearest
// error.tsx boundary. Routes the call through runServerAction rather than
// invoking `action` directly and catching client-side — a thrown error's
// message is redacted before it reaches the client in production
// regardless of catch mechanism, see runServerAction.ts for why.
//
// Generic over the action's argument list — a plain `(formData: FormData)
// => Promise<void>` action (the common case, `run` used as a <form
// action={run}>) is just T = [FormData]; an action taking a typed
// argument directly (e.g. a batch-save action called from a button's
// onClick, not a form submit) works the same way with T inferred from
// whatever's passed in.
export function useServerAction<T extends unknown[]>(
  action: (...args: T) => Promise<void>,
  options?: { onSuccess?: () => void },
) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(...args: T) {
    setError(null);
    startTransition(async () => {
      const result = await runServerAction(action, ...args);
      if (result.error) {
        setError(result.error);
      } else {
        options?.onSuccess?.();
      }
    });
  }

  return { run, isPending, error };
}
