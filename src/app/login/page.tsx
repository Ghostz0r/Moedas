import Link from "next/link";
import { login } from "./actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;

  return (
    <div className="flex flex-1 items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{process.env.NEXT_PUBLIC_APP_NAME ?? "Moedas"}</CardTitle>
          <CardDescription>Inicie sessão para aceder à sua conta.</CardDescription>
        </CardHeader>
        <CardContent>
          {erro && (
            <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {erro}
            </p>
          )}

          <form action={login} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Palavra-passe</Label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </div>

            <Button type="submit" className="mt-2">
              Entrar
            </Button>
          </form>

          <p className="mt-6 text-xs text-muted-foreground">
            O acesso é apenas por convite. Se recebeu um convite por email, use
            a hiperligação nele para definir a sua palavra-passe.
          </p>

          <p className="mt-4 text-xs text-muted-foreground">
            Ao continuar, aceita os{" "}
            <Link href="/termos" className="underline underline-offset-2 hover:text-foreground">
              Termos de Serviço
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="underline underline-offset-2 hover:text-foreground">
              Política de Privacidade
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
