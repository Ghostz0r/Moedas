"use client";

import { useState } from "react";
import { Settings2, Wand2 } from "lucide-react";
import { formatAmountCents, parseAmountToCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ADJUST_PRESETS = [5, 10, 15, -10];

// The full planning toolkit: a primary "Distribuir automaticamente" action
// (confirmed via dialog, since it can touch several categories at once)
// plus a "Ferramentas" menu grouping the less-frequent actions — keeps the
// toolbar from reading as a row of equally-weighted buttons.
export function ToolsMenu({
  unallocatedCents,
  unplannedCount,
  onDistribute,
  onAdjustAll,
  onApplyAverages,
  onRoundValues,
  onDistributeLeaving,
  onCopyPreviousMonth,
  hasPreviousMonthData,
  copyForwardCount,
  onCopyForwardCountChange,
  onCopyForwardAndSave,
  isSaving,
  onClearPlanning,
  onResetOrder,
}: {
  unallocatedCents: number;
  unplannedCount: number;
  onDistribute: () => void;
  onAdjustAll: (percent: number) => void;
  onApplyAverages: () => void;
  onRoundValues: () => void;
  onDistributeLeaving: (desiredRemainingCents: number) => void;
  onCopyPreviousMonth: () => void;
  hasPreviousMonthData: boolean;
  copyForwardCount: string;
  onCopyForwardCountChange: (value: string) => void;
  onCopyForwardAndSave: () => void;
  isSaving: boolean;
  onClearPlanning: () => void;
  onResetOrder: () => void;
}) {
  const [isDistributeOpen, setIsDistributeOpen] = useState(false);
  const [customPercent, setCustomPercent] = useState("");
  const [leaveAmount, setLeaveAmount] = useState("");

  const canDistribute = unallocatedCents > 0 && unplannedCount > 0;

  function applyCustomPercent() {
    const value = Number.parseFloat(customPercent.replace(",", "."));
    if (Number.isNaN(value)) return;
    onAdjustAll(value);
    setCustomPercent("");
  }

  function applyDistributeLeaving() {
    const trimmed = leaveAmount.trim();
    let cents = 0;
    if (trimmed !== "") {
      try {
        cents = Math.max(0, parseAmountToCents(trimmed));
      } catch {
        cents = 0;
      }
    }
    onDistributeLeaving(cents);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={() => setIsDistributeOpen(true)} disabled={!canDistribute}>
        <Wand2 className="size-3.5" /> Distribuir automaticamente
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline">
            <Settings2 className="size-3.5" /> Ferramentas
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-2">
          <DropdownMenuLabel className="px-1">Ajustar todas as categorias</DropdownMenuLabel>
          <div className="flex flex-wrap gap-2 px-1 pt-1.5 pb-2.5">
            {ADJUST_PRESETS.map((pct) => (
              <Button key={pct} type="button" size="xs" variant="outline" onClick={() => onAdjustAll(pct)}>
                {pct > 0 ? `+${pct}%` : `${pct}%`}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2 px-1 pb-2">
            <Input
              value={customPercent}
              onChange={(e) => setCustomPercent(e.target.value)}
              placeholder="%"
              inputMode="decimal"
              className="h-7 w-16 text-xs"
            />
            <Button type="button" size="xs" variant="outline" onClick={applyCustomPercent}>
              Aplicar
            </Button>
          </div>
          <DropdownMenuItem className="mx-1" onSelect={onApplyAverages}>
            Aplicar médias
          </DropdownMenuItem>
          <DropdownMenuItem className="mx-1 mt-1 mb-1" onSelect={onRoundValues}>
            Arredondar valores (€5)
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuLabel className="px-1">Alocar</DropdownMenuLabel>
          <div className="flex items-center gap-2 px-1 pt-1 pb-2">
            <span className="text-xs text-muted-foreground">Deixar</span>
            <Input
              value={leaveAmount}
              onChange={(e) => setLeaveAmount(e.target.value)}
              placeholder="0,00"
              inputMode="decimal"
              className="h-7 w-20 text-xs"
            />
            <span className="text-xs text-muted-foreground">por atribuir</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="ml-auto"
              onClick={applyDistributeLeaving}
              disabled={!canDistribute}
            >
              Aplicar
            </Button>
          </div>

          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuLabel className="px-1">Copiar</DropdownMenuLabel>
          <DropdownMenuItem className="mx-1 mt-1 mb-2" disabled={!hasPreviousMonthData} onSelect={onCopyPreviousMonth}>
            Copiar mês anterior
          </DropdownMenuItem>
          <div className="flex items-center gap-2 px-1 pb-2">
            <Input
              value={copyForwardCount}
              onChange={(e) => onCopyForwardCountChange(e.target.value)}
              inputMode="numeric"
              className="h-7 w-12 text-xs"
            />
            <span className="text-xs text-muted-foreground">meses seguintes</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="ml-auto"
              onClick={onCopyForwardAndSave}
              disabled={isSaving}
            >
              Copiar e guardar
            </Button>
          </div>

          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuLabel className="px-1">Categorias</DropdownMenuLabel>
          <DropdownMenuItem className="mx-1 mt-1" onSelect={onClearPlanning}>
            Limpar planeamento
          </DropdownMenuItem>
          <DropdownMenuItem className="mx-1 mt-1" onSelect={onResetOrder}>
            Repor ordem
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isDistributeOpen} onOpenChange={setIsDistributeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Distribuir automaticamente</DialogTitle>
            <DialogDescription>
              Distribuir {formatAmountCents(unallocatedCents)} pelas {unplannedCount} categoria
              {unplannedCount === 1 ? "" : "s"} sem orçamento, usando a média dos últimos 3 meses como referência.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDistributeOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                onDistribute();
                setIsDistributeOpen(false);
              }}
            >
              Distribuir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
