@AGENTS.md

# Moedas — Project Status

## What it is
Household finance tracker, PT-PT only, EUR only. Manual entry + CSV import + automatic bank sync (Enable Banking/Open Banking). Built for a two-person household with invite-only access.

**Live at: https://vendora.pt**

## Repo & infra
- **GitHub:** `Ghostz0r/Moedas` (private), branch `main`
- **VPS:** SSH alias `newtrader-vps` (213.32.89.253, user `ubuntu`) — repurposed from the old NewTrader paper-trading bot, which was fully wiped
- **Deploy:** GitHub Actions (`.github/workflows/deploy.yml`) auto-deploys on push to `main` via SSH → `git pull && docker compose up -d --build` on the VPS. Caddy fronts the container (`127.0.0.1:3000`) with automatic HTTPS at `vendora.pt`.
- **Database:** Supabase Cloud project `yuchyrfqnsmtdizkygfu`, connected to GitHub for auto-migrations (files in `supabase/migrations/` run automatically on push)

## Stack
Next.js 16 (App Router, Turbopack, `output: standalone`), TypeScript, Tailwind, Supabase (Postgres + Auth), Enable Banking API (Open Banking/PSD2).

**Important:** this Next.js version has real breaking changes from typical training-data knowledge — `middleware.ts` is now `proxy.ts` (exported function must be named `proxy`), `cookies()`/`params`/`searchParams` are fully async-only. Docs are vendored at `node_modules/next/dist/docs/` — check them before writing routing/server-action code.

## Security model
- **Invite-only**, no public signup. First owner created via `npm run bootstrap:owner -- "Name" email@x.com`.
- **RLS enabled on every table**, default-deny. Access gated by `household_members` membership via `is_household_member()`/`is_household_owner()` SQL functions.
- Household membership mutations (invite/remove) only happen via service-role server actions — never client-writable.
- Service-role key (`SUPABASE_SECRET_KEY`) is server-only, never in client bundles.

## Data model (`supabase/migrations/20260802220000_init_schema.sql`)
`households`, `household_members`, `household_invites` (role-aware: owner/member), `categories` (PT-PT seeded via trigger on household creation), `bank_connections`, `accounts`, `import_batches`, `transactions` (amount stored as integer cents, dedup index on `account_id + external_transaction_id`), `budgets`, `audit_log`.

## Features built
- **Auth:** login, invite-only signup via `/convite/[token]`, owner can invite/remove members (`/definicoes/membros`)
- **Accounts/Transactions CRUD** (`/contas`, `/transacoes`), PT-PT amount parsing (comma decimal)
- **CSV import**: client-side parse (papaparse) + column mapping UI, synthetic dedup key so re-imports don't duplicate
- **Enable Banking integration** (`/definicoes/ligacoes-bancarias`): RS256 JWT-signed API client, connect flow (redirect to bank, callback exchanges code for session), manual "Sincronizar agora" sync, connection removal (`deleteBankConnection` — unlinks accounts rather than deleting them, so synced history survives a disconnect). **Switched from Sandbox to Production on 2026-08-03** — app "MoedasPROD" (`4b1275d2-645f-45c6-8f2d-50eabab66764`), environment PRODUCTION but **service-restricted** (only pre-linked accounts can authorize; general availability needs an "unrestriction" request to Enable Banking). CGD is already linked at the Enable Banking Control Panel level for the household's real IBAN. Old Sandbox app id/key (`79da90b7-...`) still on disk at `.secrets/` if ever needed for testing again, just not referenced in `.env` anymore. Privacy/Terms URLs (`/privacidade`, `/termos`) and the callback redirect URL are registered on the production app.
- **Dashboard**: balance per account, spend-by-category for current month
- **Legal pages**: `/privacidade`, `/termos` (PT-PT, public routes, linked from `/login`) — not legal advice, worth a professional review before relying on as binding.

## Known gotchas hit during build (worth remembering)
1. This machine's Node is a **Windows-native install** accessible from WSL only via `/mnt/c/...` paths — `npx`/`npm` fail on pure-Linux paths (`/tmp`, job scratch dirs). Always work from `/mnt/c/Users/tsous/OneDrive/...`.
2. `create-next-app` rejects package names with capital letters — had to scaffold into a lowercase temp dir and move files in.
3. `"use server"` files may **only** export async functions — a plain object/const export breaks the build (caught this once with `ACCOUNT_TYPE_LABELS`).
4. `NEXT_PUBLIC_*` env vars are inlined at **Next.js build time**, not read at container runtime — `docker-compose.yml` passes them as `build.args` (sourced from `.env` for compose variable substitution), not just `env_file`.
5. Enable Banking's private key (`.secrets/*.pem`) must be **volume-mounted** into the container (`./.secrets:/app/.secrets:ro`) — it's gitignored and not copied into the image.
   - **File ownership on the VPS must satisfy two different readers at once**: the `docker compose --build` process (runs as host user `ubuntu`, needs to at least *list* `.secrets/` while assembling the build context, even though `.dockerignore`'s `*.pem`/`secrets/` rules mean the key is never actually copied into an image layer) and the running container's process (`nextjs`, uid 1001, gid 1001 — the Dockerfile's `adduser --system --uid 1001 nextjs` originally omitted `--ingroup nodejs`, landing the user on Alpine's `nogroup` instead; fixed). Bind mounts preserve host UID/GID verbatim, so the **correct permissions are `~/Moedas/.secrets` owned `ubuntu:1001` mode `750`, and `.pem` files owned `ubuntu:1001` mode `640`** — `chown ubuntu:1001 ~/Moedas/.secrets && chmod 750 ~/Moedas/.secrets && chown ubuntu:1001 ~/Moedas/.secrets/*.pem && chmod 640 ~/Moedas/.secrets/*.pem` (all via `sudo`). Getting this wrong in either direction breaks something different: too restrictive (e.g. `700`/`600` owned by `1001:1001`) and `ubuntu` can't read the directory to build → `docker compose up -d --build` fails at "load build context" with `error from sender: open .../.secrets: permission denied`, silently stalling the GitHub Actions deploy (container just never gets recreated, no obvious error in the app itself); too permissive for the wrong owner (e.g. staying `ubuntu:ubuntu` / uid 1000) and the *container* can't read the key → `EACCES: permission denied` surfaces in the UI as "A integração com o Enable Banking ainda não está configurada". Both hit in the same debugging session on 2026-08-03; re-apply the command above if it recurs after re-provisioning the VPS or re-copying `.secrets/`.
   - **`session.accounts` from the Enable Banking API (`/sessions` POST and `/sessions/{id}` GET) is a bare array of account UID *strings*, not objects** — the actual per-account summaries (`uid` + `identification_hash`, no name/currency) are in `session.accounts_data`. Account `name`/`currency` require a separate `GET /accounts/{uid}/details` call (`getAccountDetails()` in `src/lib/enablebanking/client.ts`). This was wrong from the initial build and only surfaced once the EACCES bug above was fixed and a real sync could execute — every prior "successful" auth silently produced accounts named "Conta sincronizada" with `external_account_id: null` and then crashed on `/accounts/undefined/transactions`. If Enable Banking's API ever changes shape again, hit `/sessions/{id}` directly with a signed JWT (see git history around 2026-08-03) to re-verify the real response before assuming the TS types are right — this is a sandbox-only integration that's had very little real traffic.
6. Supabase's default invite/reset-password email links use legacy hash-fragment session tokens, which don't reliably work with `@supabase/ssr`'s cookie-based SSR client. Fixed via a dedicated `/auth/confirm` route (`verifyOtp` with `token_hash`), but this **requires matching email template changes in the Supabase dashboard** (Site URL, Redirect URLs allowlist, and rewriting the Invite/Reset templates to link to `/auth/confirm?token_hash=...&type=...&next={{ .RedirectTo }}`) — confirm these three dashboard settings are actually saved; they weren't verified as done by end of the prior session.
7. `docker compose up -d --build` occasionally throws a harmless container-rename conflict on this VPS (leftover temp-named container from a previous recreate) — service still deploys correctly; just `docker rm -f` the stray container if it happens again.
8. GitHub fine-grained PAT needed **Administration**, **Secrets**, and **Workflows** write scopes added manually (one at a time, as each operation failed) to let Claude manage deploy keys / Actions secrets / push workflow files.

## Credentials/secrets (values are in `.env`, not repeated here)
- Supabase URL/publishable/secret keys, GitHub PAT, Enable Banking Application ID + private key path — all in local `.env` (gitignored) and mirrored on the VPS at `~/Moedas/.env` + `~/Moedas/.secrets/`.
- Two separate SSH deploy keys exist: one on the VPS (read-only, for `git pull`), one as a GitHub Actions secret `VPS_SSH_KEY` (for CI to SSH in and deploy).

## Not done yet / natural next steps
- Confirm the 3 Supabase dashboard settings (item 6 above) so **future** invites (e.g. inviting a partner) work without manual DB patching
- Request "unrestriction" from Enable Banking so the Production app isn't limited to pre-linked accounts (needed before inviting anyone else to connect their own bank)
- All fake seed data (`[seed:demo-2026]`-tagged transactions + the two manual demo accounts) and the sandbox "Mock ASPSP" test connection were purged 2026-08-03 ahead of going live with real CGD sync — household starts clean (`transactions`/`accounts`/`bank_connections` all empty; real `personal_debts`/`savings_goals`/`budgets` rows were left untouched)
- `.env` has Windows CRLF line endings — harmless so far but worth normalizing to LF eventually
