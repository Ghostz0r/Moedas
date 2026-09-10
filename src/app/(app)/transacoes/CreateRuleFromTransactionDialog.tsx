"use client";

import { useState } from "react";
import { Tag } from "lucide-react";
import { createCategoryRule } from "@/lib/actions/categoryRules";
import { useServerAction } from "@/lib/useServerAction";
import { MATCH_TYPES, MATCH_TYPE_LABELS } from "@/lib/categoryRules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Category = { id: string; name: string; type: string };

// "This transaction's source should always get this category" — creates a
// category_rules row prefilled from the transaction (e.g. a recurring
// salary transfer), instead of making the user retype the description on
// the separate Regras de categorização page. Reuses the exact same
// createCategoryRule action that page's own form uses — auto-applies to
// future CSV imports and bank syncs immediately, matches existing
// uncategorized transactions only via that page's separate bulk action.
export function CreateRuleFromTransactionDialog({
  description,
  categoryId,
  categories,
}: {
  description: string | null;
  categoryId: string | null;
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const { run, isPending, error } = useServerAction(createCategoryRule, {
    onSuccess: () => setOpen(false),
  });

  if (!description) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground"
          aria-label="Categorizar sempre transações como esta"
          title="Categorizar sempre transações como esta"
        >
          <Tag className="size-4" strokeWidth={2} />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Categorizar sempre transações como esta</DialogTitle>
          <DialogDescription>
            Cria uma regra que atribui automaticamente esta categoria a futuras transações com uma
            descrição semelhante — útil para o salário ou outras origens recorrentes. Aplica-se a
            novas importações CSV e sincronizações bancárias.
          </DialogDescription>
        </DialogHeader>
        <form action={run} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-pattern">Padrão na descrição</Label>
            <Input id="rule-pattern" name="pattern" defaultValue={description} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-matchType">Tipo de correspondência</Label>
            <Select name="matchType" defaultValue="contains">
              <SelectTrigger id="rule-matchType" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MATCH_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {MATCH_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-categoryId">Categoria</Label>
            <Select name="categoryId" defaultValue={categoryId ?? undefined} required>
              <SelectTrigger id="rule-categoryId" className="w-full">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.type === "income" ? "receita" : "despesa"})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "A criar..." : "Criar regra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
