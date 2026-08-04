"use client";

import { useState, useTransition } from "react";

// Generalizes the useTransition + try/catch + inline-error pattern already
// proven in WipeTransactionsDialog/SplitTransactionDialog, for forms that
// call a server action directly and want an inline error message + pending
// state instead of falling through to the nearest error.tsx boundary.
export function useServerAction<T extends unknown[]>(
  action: (...args: T) => Promise<void>,
  options?: { onSuccess?: () => void },
) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(...args: T) {
    setError(null);
    startTransition(async () => {
      try {
        await action(...args);
        options?.onSuccess?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Ocorreu um erro. Tente novamente.");
      }
    });
  }

  return { run, isPending, error };
}
