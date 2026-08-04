import { ListFilter } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import {
  createCategoryRule,
  deleteCategoryRule,
  applyCategoryRulesToUncategorized,
} from "@/lib/actions/categoryRules";
import { MATCH_TYPES, MATCH_TYPE_LABELS } from "@/lib/categoryRules";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default async function RegrasCategoriasPage({
  searchParams,
}: {
  searchParams: Promise<{ aplicadas?: string }>;
}) {
  const { aplicadas } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: rules }, { data: categories }] = await Promise.all([
    supabase
      .from("category_rules")
      .select("id, pattern, match_type, categories(name)")
      .eq("household_id", current.householdId)
      .order("created_at", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, type")
      .eq("household_id", current.householdId)
      .order("name"),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Regras de categorização</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Atribua automaticamente uma categoria a transações cuja descrição corresponda a um padrão —
          aplicado a novas importações CSV e sincronizações bancárias.
        </p>
      </div>

      {aplicadas !== undefined && (
        <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          {Number(aplicadas) > 0
            ? `${aplicadas} transação(ões) sem categoria foram categorizadas automaticamente.`
            : "Nenhuma transação sem categoria correspondeu às regras atuais."}
        </p>
      )}

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Regras atuais</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {rules?.length ? (
            rules.map((rule) => {
              const category = rule.categories as unknown as { name: string } | null;
              return (
                <div
                  key={rule.id}
                  className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <p className="min-w-0 text-sm text-foreground">
                    Se a descrição{" "}
                    <span className="text-muted-foreground">
                      {MATCH_TYPE_LABELS[rule.match_type as keyof typeof MATCH_TYPE_LABELS]}
                    </span>{" "}
                    <span className="font-medium">&ldquo;{rule.pattern}&rdquo;</span> →{" "}
                    <span className="font-medium">{category?.name}</span>
                  </p>
                  <ConfirmDeleteDialog
                    action={deleteCategoryRule}
                    fields={{ ruleId: rule.id }}
                    title="Eliminar regra"
                    description={
                      <>
                        Esta ação elimina permanentemente a regra que atribui{" "}
                        <strong>&ldquo;{rule.pattern}&rdquo;</strong> a <strong>{category?.name}</strong>. As
                        transações já categorizadas por ela mantêm a categoria atual.
                      </>
                    }
                    trigger={
                      <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                        Eliminar
                      </Button>
                    }
                  />
                </div>
              );
            })
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <ListFilter className="size-5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Ainda não tem regras definidas</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Crie a primeira regra abaixo.</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Nova regra</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createCategoryRule} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pattern">Padrão na descrição</Label>
              <Input id="pattern" name="pattern" required placeholder="ex.: Continente" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="matchType">Tipo de correspondência</Label>
              <Select name="matchType" defaultValue="contains">
                <SelectTrigger id="matchType" className="w-full">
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
              <Label htmlFor="categoryId">Categoria</Label>
              <Select name="categoryId" required>
                <SelectTrigger id="categoryId" className="w-full">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name} ({category.type === "income" ? "receita" : "despesa"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="mt-1 self-start">
              Criar regra
            </Button>
          </form>
        </CardContent>
      </Card>

      <form action={applyCategoryRulesToUncategorized}>
        <Button type="submit" variant="outline" className="h-auto max-w-full py-2 text-center whitespace-normal">
          Aplicar regras a transações existentes sem categoria
        </Button>
      </form>
    </div>
  );
}
