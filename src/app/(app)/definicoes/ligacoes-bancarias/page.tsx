import { Landmark, Link2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { startBankConnection, syncBankConnection, deleteBankConnection } from "@/lib/actions/bankConnections";
import { listAspsps } from "@/lib/enablebanking/client";
import { formatDate } from "@/lib/format";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

// 90 days ago, as a plain "YYYY-MM-DD" string — matches the server action's
// own default so the date input's placeholder reads correctly, without
// round-tripping through toISOString() on a value that already has no time
// component (see CLAUDE.md's month.ts gotcha for why that pattern is risky
// in general; here there's no local-vs-UTC formatting step afterward, so
// it's safe, but built the same explicit way for consistency).
function defaultDateFromIso(): string {
  return new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const CONNECTION_STATUS_LABELS: Record<string, string> = {
  pending: "pendente",
  active: "ativa",
  expired: "expirada",
  revoked: "revogada",
};

// Deliberately generic iconography (a plain bank glyph, not the institution's
// real logo) — avoids any trademark implication of an official partnership.
const CONNECTION_STATUS_VARIANT: Record<string, "success" | "warning" | "destructive"> = {
  pending: "warning",
  active: "success",
  expired: "warning",
  revoked: "destructive",
};

export default async function LigacoesBancariasPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; sucesso?: string }>;
}) {
  const { erro, sucesso } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: connections } = await supabase
    .from("bank_connections")
    .select("id, institution_id, status, consent_expires_at, accounts(id, name)")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: false });

  let aspsps: { name: string; country: string }[] = [];
  let aspspError: string | null = null;
  try {
    aspsps = await listAspsps("PT");
  } catch (err) {
    aspspError =
      err instanceof Error
        ? err.message
        : "Não foi possível obter a lista de bancos.";
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Ligações bancárias</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sincronização automática via Enable Banking (Open Banking).
        </p>
      </div>

      {erro && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{erro}</p>
      )}
      {sucesso && (
        <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          Conta ligada com sucesso.
        </p>
      )}

      {connections?.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {connections.map((conn) => {
            const accounts = conn.accounts as unknown as { id: string; name: string }[];
            return (
              <Card key={conn.id} size="sm" interactive>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Landmark className="size-5" strokeWidth={2} />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{conn.institution_id}</p>
                        {conn.consent_expires_at && (
                          <p className="text-xs text-muted-foreground">
                            Válido até {formatDate(conn.consent_expires_at)}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={CONNECTION_STATUS_VARIANT[conn.status] ?? "warning"} dot>
                      {CONNECTION_STATUS_LABELS[conn.status] ?? conn.status}
                    </Badge>
                  </div>

                  {accounts?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {accounts.map((a) => (
                        <span
                          key={a.id}
                          className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground"
                        >
                          {a.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Sem contas associadas ainda.</p>
                  )}

                  {conn.status === "active" && (
                    <form action={syncBankConnection} className="flex flex-wrap items-end gap-1.5">
                      <input type="hidden" name="bankConnectionId" value={conn.id} />
                      <div className="flex flex-col gap-1">
                        <Label htmlFor={`dateFrom-${conn.id}`} className="text-[11px] text-muted-foreground">
                          De
                        </Label>
                        <Input
                          id={`dateFrom-${conn.id}`}
                          type="date"
                          name="dateFrom"
                          defaultValue={defaultDateFromIso()}
                          className="h-8 w-36 text-xs"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label htmlFor={`dateTo-${conn.id}`} className="text-[11px] text-muted-foreground">
                          Até (opcional)
                        </Label>
                        <Input id={`dateTo-${conn.id}`} type="date" name="dateTo" className="h-8 w-36 text-xs" />
                      </div>
                      <Button type="submit" variant="outline" size="sm" className="h-8 flex-1">
                        Sincronizar
                      </Button>
                    </form>
                  )}
                  <div className="flex items-center gap-2">
                    <div className={conn.status === "active" ? "" : "flex-1"}>
                      <ConfirmDeleteDialog
                        action={deleteBankConnection}
                        fields={{ bankConnectionId: conn.id }}
                        title="Remover ligação bancária"
                        description={
                          <>
                            Esta ação remove a ligação a <strong>{conn.institution_id}</strong>. As contas
                            associadas mantêm-se com o histórico já sincronizado, mas deixam de receber novas
                            transações automaticamente.
                          </>
                        }
                        confirmLabel="Remover"
                        pendingLabel="A remover..."
                        trigger={
                          <Button
                            type="button"
                            variant={conn.status === "active" ? "ghost" : "outline"}
                            size={conn.status === "active" ? "icon-sm" : "sm"}
                            className={
                              conn.status === "active"
                                ? "text-muted-foreground hover:text-destructive"
                                : "w-full text-muted-foreground hover:text-destructive"
                            }
                            aria-label="Remover ligação"
                            title="Remover ligação"
                          >
                            {conn.status === "active" ? <Trash2 className="size-4" strokeWidth={2} /> : "Remover"}
                          </Button>
                        }
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card size="sm">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Link2 className="size-5" strokeWidth={2} />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Ainda não tem ligações bancárias</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Ligue uma conta abaixo para sincronizar transações automaticamente.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Ligar uma nova conta</CardTitle>
        </CardHeader>
        <CardContent>
          {aspspError ? (
            <p className="text-sm text-muted-foreground">
              A integração com o Enable Banking ainda não está configurada ({aspspError}).
            </p>
          ) : (
            <form action={startBankConnection} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="aspspName">Banco</Label>
                <Select name="aspspName" required>
                  <SelectTrigger id="aspspName" className="w-full">
                    <SelectValue placeholder="Selecione um banco" />
                  </SelectTrigger>
                  <SelectContent>
                    {aspsps.map((aspsp) => (
                      <SelectItem key={aspsp.name} value={aspsp.name}>
                        {aspsp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="dateFrom">Histórico desde</Label>
                  <Input id="dateFrom" type="date" name="dateFrom" defaultValue={defaultDateFromIso()} />
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="dateTo">Até (opcional)</Label>
                  <Input id="dateTo" type="date" name="dateTo" />
                </div>
              </div>
              <input type="hidden" name="aspspCountry" value="PT" />
              <Button type="submit" className="self-start">Ligar</Button>
            </form>
          )}

          <p className="mt-3 text-xs text-muted-foreground">
            Vai ser reencaminhado para o site do banco para autorizar o acesso.
            A autorização é válida por 90 dias — depois disso terá de a renovar
            aqui. O histórico disponível depende também do que o próprio banco
            permitir — pode ser menos do que o escolhido.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
