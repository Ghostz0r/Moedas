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
export function useServerAction(
  action: (formData: FormData) => Promise<void>,
  options?: { onSuccess?: () => void },
) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await runServerAction(action, formData);
      if (result.error) {
        setError(result.error);
      } else {
        options?.onSuccess?.();
      }
    });
  }

  return { run, isPending, error };
}
