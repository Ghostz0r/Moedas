"use client";

import { syncBankConnection } from "@/lib/actions/bankConnections";
import { useServerAction } from "@/lib/useServerAction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// A sync can genuinely take a while (multiple Enable Banking calls per
// account, plus pagination) — with no pending state, a bare <form> gave no
// feedback at all while it ran, which invited exactly the double-click
// that made two syncs race against each other.
export function SyncConnectionForm({
  bankConnectionId,
  defaultDateFrom,
}: {
  bankConnectionId: string;
  defaultDateFrom: string;
}) {
  const { run, isPending, error } = useServerAction(syncBankConnection);

  return (
    <div className="flex flex-col gap-1.5">
      <form action={run} className="flex flex-wrap items-end gap-1.5">
        <input type="hidden" name="bankConnectionId" value={bankConnectionId} />
        <div className="flex flex-col gap-1">
          <Label htmlFor={`dateFrom-${bankConnectionId}`} className="text-[11px] text-muted-foreground">
            De
          </Label>
          <Input
            id={`dateFrom-${bankConnectionId}`}
            type="date"
            name="dateFrom"
            defaultValue={defaultDateFrom}
            disabled={isPending}
            className="h-8 w-36 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={`dateTo-${bankConnectionId}`} className="text-[11px] text-muted-foreground">
            Até (opcional)
          </Label>
          <Input
            id={`dateTo-${bankConnectionId}`}
            type="date"
            name="dateTo"
            disabled={isPending}
            className="h-8 w-36 text-xs"
          />
        </div>
        <Button type="submit" variant="outline" size="sm" className="h-8 flex-1" disabled={isPending}>
          {isPending ? "A sincronizar..." : "Sincronizar"}
        </Button>
      </form>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
