"use client";

import { useState, useTransition } from "react";
import { Eraser } from "lucide-react";
import { wipeAccountTransactions } from "@/lib/actions/accounts";
import { runServerAction } from "@/lib/runServerAction";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function WipeTransactionsDialog({ accountId, accountName }: { accountId: string; accountName: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("accountId", accountId);
      const result = await runServerAction(wipeAccountTransactions, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-label="Limpar histórico de transações"
          title="Limpar histórico de transações"
        >
          <Eraser className="size-4" strokeWidth={2} />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Limpar histórico de transações</DialogTitle>
          <DialogDescription>
            Isto apaga permanentemente todas as transações de <strong>{accountName}</strong> — a conta em si
            mantém-se (nome, tipo e ligação bancária, se existir). Útil depois de uma importação CSV duplicada
            ou uma sincronização com dados errados. Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? "A limpar..." : "Limpar transações"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
