# Moedas

Aplicação de gestão financeira familiar (PT-PT). Next.js + Supabase, hospedada em VPS próprio.

## Stack

- **Frontend/backend:** Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Base de dados/auth:** Supabase (Postgres + Auth), acesso controlado por Row Level Security
- **Sincronização bancária:** [Enable Banking](https://enablebanking.com) (Open Banking/PSD2). A app atual usa a aplicação **Sandbox** (só bancos de teste — CGD requer uma aplicação Production separada, a criar mais tarde)
- **Deployment:** Docker, num VPS próprio (`vendora.pt`), atrás de Caddy (TLS automático)
- **CI/CD:** GitHub Actions (deploy automático no push para `main`); migrações da base de dados aplicadas automaticamente pela integração GitHub↔Supabase

## Funcionalidades

- **Contas e transações**: manuais, criadas/editadas na app.
- **Importação CSV**: mapeamento de colunas (data/descrição/valor), formato de data configurável, deteção de duplicados numa reimportação.
- **Sincronização bancária (Enable Banking)**: liga uma conta via redirecionamento para o banco, sincroniza saldo/transações; a autorização dura até 90 dias, depois é preciso reautorizar.
- **Painel**: saldo por conta, gastos por categoria no mês atual.

## Modelo de acesso

Moedas é **apenas por convite** — não existe registo público. O primeiro utilizador (proprietário do agregado) é criado através de um script (ver abaixo); a partir daí, o proprietário convida outros membros pela aplicação.

Todas as tabelas usam Row Level Security no Supabase: o acesso aos dados é sempre limitado aos membros do agregado (`household`) a que a conta pertence. A gestão de membros (convidar/remover) só corre através de server actions com a service-role key — nunca diretamente do browser.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

### Variáveis de ambiente

Ver `.env` (não commitado). Necessárias:

| Variável | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cliente Supabase (browser + servidor) |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | Cliente admin (apenas servidor — bypassa RLS) |
| `NEXT_PUBLIC_SITE_URL` | Usado para construir os links de convite/callback |
| `ENABLEBANKING_APPLICATION_ID` / `ENABLEBANKING_PRIVATE_KEY_PATH` | Integração de sincronização bancária |

A chave privada do Enable Banking (`.pem`, descarregada uma única vez ao criar a aplicação no Control Panel) fica em `.secrets/` (nunca commitado — `.gitignore` exclui `*.pem` e `.secrets/`). No VPS, o `docker-compose.yml` monta essa pasta como volume só de leitura para o container conseguir ler o ficheiro.

### Criar o primeiro utilizador (proprietário)

Não há registo público, por isso o primeiro agregado + proprietário é criado assim:

```bash
npm run bootstrap:owner -- "Família Sousa" owner@example.com
```

Isto cria o agregado e envia um email de convite (via Supabase Auth) para definir a palavra-passe.

### Configuração dos emails de convite/reset (Supabase Dashboard)

Os links por omissão do Supabase Auth usam tokens em hash fragment (`#access_token=...`),
que nunca chegam ao servidor — quebra a proteção de rotas em `proxy.ts`, que depende de
sessão via cookie SSR. Por isso a app usa uma rota própria, `/auth/confirm`, que faz
`verifyOtp({ token_hash })` no servidor. Isto exige três configurações no dashboard
(**Authentication → URL Configuration** e **Authentication → Email Templates**), que não
são geridas por código/migrações:

1. **Site URL**: `https://vendora.pt`
2. **Redirect URLs**: incluir `https://vendora.pt/*` (necessário para `inviteUserByEmail`
   aceitar o `redirectTo` que `inviteMember` envia — confirmado a funcionar via
   `auth.admin.generateLink`, que devolve o `redirect_to` pedido sem o descartar)
3. **Email Templates → Invite user** e **Reset Password**: substituir o link do template
   (por omissão usa `{{ .ConfirmationURL }}`) por um link direto a `/auth/confirm`:

   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next={{ .RedirectTo }}
   ```

   No template de **Reset Password**, o mesmo mas com `type=recovery` em vez de `type=invite`.

Estas três definições não estavam confirmadas como guardadas à data deste commit — verificar
manualmente no dashboard antes de confiar no fluxo de convite/reset em produção.

## Base de dados

As migrações vivem em `supabase/migrations/`. São aplicadas automaticamente pela integração GitHub da Supabase ao fazer push para `main` — não é necessário correr nada manualmente em produção.

Para desenvolvimento local com a CLI do Supabase (opcional):

```bash
supabase db push
```

## Deployment

Em produção em **https://vendora.pt**.

Docker (`Dockerfile`, saída `standalone`) + `docker-compose.yml`, atrás de Caddy no VPS. O container só escuta em `127.0.0.1:3000` — é o Caddy que expõe HTTPS publicamente.

Deploy automático via GitHub Actions (`.github/workflows/deploy.yml`) no push para `main`: liga-se ao VPS por SSH (chave dedicada, guardada como secret do repositório — `VPS_SSH_KEY`/`VPS_HOST`/`VPS_USER`), faz `git pull` e `docker compose up -d --build`. O próprio VPS tem uma segunda chave, só de leitura, para conseguir clonar/atualizar o repositório (repositório privado).

Nota: `NEXT_PUBLIC_*` são embutidas no bundle do browser em *build time* — o `docker-compose.yml` passa-as como build args (lidas do `.env` do VPS), não bastaria só `env_file`.

O `.env` real no VPS (`~/Moedas/.env`) não é gerido pelo Git — atualizar manualmente se as chaves mudarem.

## Estrutura

```
src/
  app/            rotas (App Router)
  lib/
    actions/      server actions (mutações)
    supabase/     clientes Supabase (browser, servidor, admin)
supabase/
  migrations/     esquema da base de dados + políticas RLS
scripts/
  bootstrap-owner.ts   criação do primeiro agregado/proprietário
```
