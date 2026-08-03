import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import {
  createCategoryRule,
  deleteCategoryRule,
  applyCategoryRulesToUncategorized,
} from "@/lib/actions/categoryRules";
import { MATCH_TYPES, MATCH_TYPE_LABELS } from "@/lib/categoryRules";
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
        <h1 className="text-2xl font-semibold text-foreground">Regras de categorização</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Atribua automaticamente uma categoria a transações cuja descrição corresponda a um padrão —
          aplicado a novas importações CSV e sincronizações bancárias.
        </p>
      </div>

      {aplicadas !== undefined && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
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
                <div key={rule.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm text-foreground">
                    Se a descrição{" "}
                    <span className="text-muted-foreground">
                      {MATCH_TYPE_LABELS[rule.match_type as keyof typeof MATCH_TYPE_LABELS]}
                    </span>{" "}
                    <span className="font-medium">&ldquo;{rule.pattern}&rdquo;</span> →{" "}
                    <span className="font-medium">{category?.name}</span>
                  </p>
                  <form action={deleteCategoryRule}>
                    <input type="hidden" name="ruleId" value={rule.id} />
                    <Button type="submit" variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                      Eliminar
                    </Button>
                  </form>
                </div>
              );
            })
          ) : (
            <p className="py-2 text-sm text-muted-foreground">Ainda não tem regras definidas.</p>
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
        <Button type="submit" variant="outline">
          Aplicar regras a transações existentes sem categoria
        </Button>
      </form>
    </div>
  );
}
