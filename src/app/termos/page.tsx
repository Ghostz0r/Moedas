import Link from "next/link";
import { Wallet } from "lucide-react";

export const metadata = {
  title: "Termos de Serviço — Moedas",
};

export default function TermosPage() {
  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <header className="border-b border-border/70 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="size-4" strokeWidth={2.25} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-foreground">Moedas</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Termos de Serviço</h1>
        <p className="mt-1 text-sm text-muted-foreground">Última atualização: 3 de agosto de 2026</p>

        <div className="mt-8 flex flex-col gap-6 text-sm leading-relaxed text-foreground">
          <p>
            Estes Termos de Serviço regulam a utilização do Moedas, uma aplicação de gestão financeira pessoal e
            familiar. Ao aceder ou usar a aplicação, aceita estes termos.
          </p>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">1. Acesso ao serviço</h2>
            <p className="text-muted-foreground">
              O acesso ao Moedas é apenas por convite, gerido pelo responsável de cada agregado familiar. É
              responsável por manter as suas credenciais de acesso confidenciais e por toda a atividade que
              ocorra na sua conta.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">2. Utilização adequada</h2>
            <p className="text-muted-foreground">
              O serviço destina-se exclusivamente a uso pessoal e não comercial, para gestão das finanças do seu
              agregado familiar. Compromete-se a não usar a aplicação para fins ilegais, nem a tentar aceder a
              dados de outros agregados familiares ou contornar os controlos de acesso da aplicação.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">3. Ligações bancárias (Open Banking)</h2>
            <p className="text-muted-foreground">
              A funcionalidade de sincronização automática usa o Enable Banking como prestador de serviços de
              agregação bancária ao abrigo da PSD2. Ao autorizar uma ligação, está a conceder consentimento
              explícito para que a aplicação aceda a informação de contas e transações do banco selecionado,
              pelo período de validade que autorizar. Pode revogar esse consentimento a qualquer momento,
              removendo a ligação na aplicação.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">4. Não é aconselhamento financeiro</h2>
            <p className="text-muted-foreground">
              O Moedas é uma ferramenta de organização e visualização de dados financeiros. A informação
              apresentada — incluindo orçamentos, previsões, categorizações automáticas e alertas — tem caráter
              meramente informativo e não constitui aconselhamento financeiro, fiscal ou de investimento. A
              exatidão dos dados sincronizados automaticamente depende de terceiros (bancos e o prestador de
              Open Banking) e não é garantida.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">5. Disponibilidade do serviço</h2>
            <p className="text-muted-foreground">
              O serviço é fornecido &ldquo;tal como está&rdquo;, sem garantias de disponibilidade contínua ou ausência de
              erros. Podemos suspender ou descontinuar funcionalidades, ou realizar manutenção, sem aviso prévio.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">6. Limitação de responsabilidade</h2>
            <p className="text-muted-foreground">
              Na máxima medida permitida por lei, não somos responsáveis por danos indiretos, perda de dados ou
              decisões financeiras tomadas com base na informação apresentada na aplicação.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">7. Encerramento de conta</h2>
            <p className="text-muted-foreground">
              O responsável do agregado familiar pode remover membros a qualquer momento. Qualquer membro pode
              solicitar o encerramento da sua conta e a eliminação dos seus dados, conforme descrito na{" "}
              <Link href="/privacidade" className="text-primary underline-offset-4 hover:underline">
                Política de Privacidade
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">8. Alterações aos termos</h2>
            <p className="text-muted-foreground">
              Podemos atualizar estes termos ocasionalmente. A utilização continuada da aplicação após uma
              alteração material constitui aceitação dos novos termos.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">9. Lei aplicável</h2>
            <p className="text-muted-foreground">
              Estes termos regem-se pela lei portuguesa.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">10. Contacto</h2>
            <p className="text-muted-foreground">
              Para questões sobre estes termos, contacte:{" "}
              <a href="mailto:tsousagame@gmail.com" className="text-primary underline-offset-4 hover:underline">
                tsousagame@gmail.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <Link href="/" className="text-sm text-primary underline-offset-4 hover:underline">
            ← Voltar ao início
          </Link>
        </div>
      </main>
    </div>
  );
}
