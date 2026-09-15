import { createClient } from "@/lib/supabase/server";
import { requireHousehold, AUTO_INCOME_CATEGORY } from "@/lib/household";
import { updateIncomeCategorySetting } from "@/lib/actions/household";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default async function ReceitaEsperadaPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: incomeCategories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("household_id", current.householdId)
    .eq("type", "income")
    .order("name");

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Receita esperada</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha qual categoria de receita o Planeamento deve usar para calcular a receita esperada, o valor por
          atribuir e a taxa de poupança.
        </p>
      </div>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Categoria de receita</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateIncomeCategorySetting} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="categoryId">Considerar como receita esperada</Label>
              <Select name="categoryId" defaultValue={current.incomeCategoryId ?? AUTO_INCOME_CATEGORY}>
                <SelectTrigger id="categoryId" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO_INCOME_CATEGORY}>Automático (categoria Salário)</SelectItem>
                  {incomeCategories?.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                &ldquo;Automático&rdquo; usa a categoria chamada &ldquo;Salário&rdquo; — a mesma lógica de sempre.
                Escolha outra categoria se a sua receita principal estiver noutro sítio.
              </p>
            </div>
            <Button type="submit" className="mt-1 self-start">
              Guardar
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
