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
- **Enable Banking integration** (`/definicoes/ligacoes-bancarias`): RS256 JWT-signed API client, connect flow (redirect to bank, callback exchanges code for session), manual "Sincronizar agora" sync. **Currently Sandbox only** — real API auth verified working live, but only test banks available (BBVA sandbox creds: `user1`/`1234`/OTP `012345`). **CGD requires a separate Production app** in Enable Banking's Control Panel (not created yet).
- **Dashboard**: balance per account, spend-by-category for current month

## Known gotchas hit during build (worth remembering)
1. This machine's Node is a **Windows-native install** accessible from WSL only via `/mnt/c/...` paths — `npx`/`npm` fail on pure-Linux paths (`/tmp`, job scratch dirs). Always work from `/mnt/c/Users/tsous/OneDrive/...`.
2. `create-next-app` rejects package names with capital letters — had to scaffold into a lowercase temp dir and move files in.
3. `"use server"` files may **only** export async functions — a plain object/const export breaks the build (caught this once with `ACCOUNT_TYPE_LABELS`).
4. `NEXT_PUBLIC_*` env vars are inlined at **Next.js build time**, not read at container runtime — `docker-compose.yml` passes them as `build.args` (sourced from `.env` for compose variable substitution), not just `env_file`.
5. Enable Banking's private key (`.secrets/*.pem`) must be **volume-mounted** into the container (`./.secrets:/app/.secrets:ro`) — it's gitignored and not copied into the image.
   - **File ownership on the VPS must match the container's runtime UID.** The Dockerfile's `adduser --system --uid 1001 nextjs` originally omitted `--ingroup nodejs`, so the `nextjs` user's *group* landed on Alpine's `nogroup` (65533) instead of the `nodejs` group (gid 1001) — fixed now, but the already-running container still has that stale gid until the image is rebuilt. Either way, host-side `~/Moedas/.secrets` and the `.pem` file must be `chown 1001:1001` (numeric UID/GID, no matching host user needed) with `700`/`600` perms — bind mounts preserve host UID/GID verbatim, so a file owned by `ubuntu` (uid 1000) at mode `600`/`700` is unreadable to the container's uid-1001 process → `EACCES: permission denied` surfaces in the UI as "A integração com o Enable Banking ainda não está configurada". Fixed once already (2026-08-03); if it recurs after re-provisioning the VPS or re-copying `.secrets/`, re-run `sudo chown -R 1001:1001 ~/Moedas/.secrets && sudo chmod 700 ~/Moedas/.secrets && sudo chmod 600 ~/Moedas/.secrets/*.pem`.
6. Supabase's default invite/reset-password email links use legacy hash-fragment session tokens, which don't reliably work with `@supabase/ssr`'s cookie-based SSR client. Fixed via a dedicated `/auth/confirm` route (`verifyOtp` with `token_hash`), but this **requires matching email template changes in the Supabase dashboard** (Site URL, Redirect URLs allowlist, and rewriting the Invite/Reset templates to link to `/auth/confirm?token_hash=...&type=...&next={{ .RedirectTo }}`) — confirm these three dashboard settings are actually saved; they weren't verified as done by end of the prior session.
7. `docker compose up -d --build` occasionally throws a harmless container-rename conflict on this VPS (leftover temp-named container from a previous recreate) — service still deploys correctly; just `docker rm -f` the stray container if it happens again.
8. GitHub fine-grained PAT needed **Administration**, **Secrets**, and **Workflows** write scopes added manually (one at a time, as each operation failed) to let Claude manage deploy keys / Actions secrets / push workflow files.

## Credentials/secrets (values are in `.env`, not repeated here)
- Supabase URL/publishable/secret keys, GitHub PAT, Enable Banking Application ID + private key path — all in local `.env` (gitignored) and mirrored on the VPS at `~/Moedas/.env` + `~/Moedas/.secrets/`.
- Two separate SSH deploy keys exist: one on the VPS (read-only, for `git pull`), one as a GitHub Actions secret `VPS_SSH_KEY` (for CI to SSH in and deploy).

## Not done yet / natural next steps
- Confirm the 3 Supabase dashboard settings (item 6 above) so **future** invites (e.g. inviting a partner) work without manual DB patching
- Create an Enable Banking **Production** application for real CGD access
- Budgets UI, recurring transaction detection, category rules (all in original plan, not built)
- `.env` has Windows CRLF line endings — harmless so far but worth normalizing to LF eventually
