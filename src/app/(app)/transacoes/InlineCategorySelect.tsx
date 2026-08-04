"use client";

import { useState } from "react";
import { updateTransactionCategory } from "@/lib/actions/transactions";
import { useServerAction } from "@/lib/useServerAction";
import { CategoryIcon, categoryBadgeStyle } from "@/lib/categoryIcons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NONE = "__none__";

type Category = { id: string; name: string; type: string };

// Click the category icon badge to reassign a transaction's category
// on the spot, without opening the full edit/split dialog — the single
// most common post-import cleanup action.
export function InlineCategorySelect({
  transactionId,
  categoryId,
  categoryName,
  categories,
}: {
  transactionId: string;
  categoryId: string | null;
  categoryName: string | null;
  categories: Category[];
}) {
  const [editing, setEditing] = useState(false);
  const { run, isPending } = useServerAction(updateTransactionCategory, {
    onSuccess: () => setEditing(false),
  });

  if (editing) {
    return (
      <Select
        defaultValue={categoryId ?? NONE}
        open
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
        onValueChange={(value) => {
          const formData = new FormData();
          formData.set("transactionId", transactionId);
          if (value !== NONE) formData.set("categoryId", value);
          run(formData);
        }}
      >
        <SelectTrigger size="sm" className="h-8 w-36 shrink-0" disabled={isPending}>
          <SelectValue placeholder="Sem categoria" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Sem categoria</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-shadow hover:ring-2 hover:ring-ring/40"
      style={categoryBadgeStyle(categoryName)}
      aria-label={`Categoria: ${categoryName ?? "sem categoria"}. Clique para alterar.`}
      title="Alterar categoria"
    >
      <CategoryIcon name={categoryName} className="size-4" />
    </button>
  );
}
