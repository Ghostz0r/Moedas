import Link from "next/link";
import { Wallet } from "lucide-react";

export const metadata = {
  title: "Política de Privacidade — Moedas",
};

export default function PrivacidadePage() {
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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Política de Privacidade</h1>
        <p className="mt-1 text-sm text-muted-foreground">Última atualização: 3 de agosto de 2026</p>

        <div className="mt-8 flex flex-col gap-6 text-sm leading-relaxed text-foreground">
          <p>
            Esta Política de Privacidade explica que dados o Moedas (&ldquo;a aplicação&rdquo;, &ldquo;nós&rdquo;) recolhe, como os
            utiliza e que direitos tem sobre eles, em conformidade com o Regulamento Geral sobre a Proteção de
            Dados (RGPD). O Moedas é uma aplicação de gestão financeira pessoal e familiar, de acesso apenas
            por convite.
          </p>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">1. Dados que recolhemos</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li><span className="text-foreground">Dados de conta:</span> nome e endereço de email, usados para autenticação e convites.</li>
              <li>
                <span className="text-foreground">Dados financeiros:</span> contas, transações e categorias que
                introduz manualmente, importa via ficheiro CSV, ou sincroniza automaticamente através de uma
                ligação bancária (Open Banking).
              </li>
              <li>
                <span className="text-foreground">Dados de ligações bancárias:</span> quando autoriza uma ligação
                a um banco, o identificador da instituição e os metadados da autorização (validade, estado) são
                guardados; as credenciais bancárias em si nunca passam pelos nossos servidores — a autenticação
                é feita diretamente no site do seu banco.
              </li>
              <li><span className="text-foreground">Dados técnicos:</span> registos de acesso e sessão, necessários para manter a sua sessão autenticada em segurança.</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">2. Como usamos os seus dados</h2>
            <p className="text-muted-foreground">
              Os dados recolhidos são usados exclusivamente para prestar o serviço: mostrar saldos e transações,
              gerar orçamentos, gráficos e alertas, e sincronizar transações bancárias quando ativa essa opção.
              Não vendemos nem partilhamos os seus dados com terceiros para efeitos de publicidade.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">3. Com quem partilhamos dados</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>
                <span className="text-foreground">Supabase</span> — alojamento da base de dados e autenticação.
                Os seus dados ficam protegidos por controlo de acesso ao nível da base de dados (Row Level
                Security), restrito aos membros do seu agregado familiar.
              </li>
              <li>
                <span className="text-foreground">Enable Banking</span> — prestador de serviços de agregação
                bancária (Open Banking/PSD2), usado apenas quando autoriza expressamente uma ligação bancária.
                Está sujeito à sua própria política de privacidade e licenciamento regulatório.
              </li>
            </ul>
            <p className="mt-2 text-muted-foreground">
              Nenhum outro terceiro tem acesso aos seus dados financeiros.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">4. Conservação e eliminação de dados</h2>
            <p className="text-muted-foreground">
              Os seus dados são conservados enquanto a sua conta estiver ativa. Pode solicitar a eliminação da
              sua conta e de todos os dados associados a qualquer momento, contactando o responsável pelo
              agregado familiar ou através do email de contacto abaixo.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">5. Os seus direitos</h2>
            <p className="text-muted-foreground">
              Nos termos do RGPD, tem direito a aceder, retificar, apagar ou exportar os seus dados pessoais, e a
              opor-se ou limitar o seu tratamento. Pode também apresentar reclamação junto da Comissão Nacional
              de Proteção de Dados (CNPD). Para exercer qualquer um destes direitos, contacte-nos através do
              email abaixo.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">6. Segurança</h2>
            <p className="text-muted-foreground">
              O acesso à aplicação é apenas por convite. Todas as ligações são cifradas (HTTPS), e o acesso aos
              dados de cada agregado familiar é isolado ao nível da base de dados através de políticas de Row
              Level Security — nenhum utilizador consegue aceder a dados de outro agregado.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">7. Cookies</h2>
            <p className="text-muted-foreground">
              Usamos apenas cookies estritamente necessários para manter a sua sessão iniciada. Não usamos
              cookies de publicidade, analítica de terceiros ou seguimento entre sites.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">8. Alterações a esta política</h2>
            <p className="text-muted-foreground">
              Podemos atualizar esta política ocasionalmente. Alterações materiais serão comunicadas aos membros
              do agregado familiar.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">9. Contacto</h2>
            <p className="text-muted-foreground">
              Para questões sobre esta política ou sobre os seus dados, contacte:{" "}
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
