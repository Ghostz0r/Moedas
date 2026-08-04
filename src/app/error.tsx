"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" strokeWidth={2} />
      </span>
      <div>
        <p className="text-sm font-medium text-foreground">Ocorreu um erro inesperado.</p>
        <p className="mt-0.5 max-w-sm text-sm text-muted-foreground">
          {error.message || "Tente novamente ou contacte o suporte se o problema persistir."}
        </p>
      </div>
      <Button variant="outline" onClick={unstable_retry} className="mt-1">
        Tentar novamente
      </Button>
    </div>
  );
}
