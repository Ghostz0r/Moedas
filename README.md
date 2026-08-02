# Moedas

Aplicação de gestão financeira familiar (PT-PT). Next.js + Supabase, hospedada em VPS próprio.

## Stack

- **Frontend/backend:** Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Base de dados/auth:** Supabase (Postgres + Auth), acesso controlado por Row Level Security
- **Sincronização bancária:** [Enable Banking](https://enablebanking.com) (Open Banking/PSD2), com CGD como banco inicial
- **Deployment:** Docker, num VPS próprio (`vendora.pt`), atrás de Caddy (TLS automático)
- **CI/CD:** GitHub Actions (deploy automático no push para `main`); migrações da base de dados aplicadas automaticamente pela integração GitHub↔Supabase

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

### Criar o primeiro utilizador (proprietário)

Não há registo público, por isso o primeiro agregado + proprietário é criado assim:

```bash
npm run bootstrap:owner -- "Família Sousa" owner@example.com
```

Isto cria o agregado e envia um email de convite (via Supabase Auth) para definir a palavra-passe.

## Base de dados

As migrações vivem em `supabase/migrations/`. São aplicadas automaticamente pela integração GitHub da Supabase ao fazer push para `main` — não é necessário correr nada manualmente em produção.

Para desenvolvimento local com a CLI do Supabase (opcional):

```bash
supabase db push
```

## Deployment

Docker (`Dockerfile`, saída `standalone`) + `docker-compose.yml`, atrás de Caddy no VPS (`vendora.pt`). Deploy automático via GitHub Actions no push para `main` — ver `.github/workflows/`.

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
