# CLAUDE.md — Ta3lim (تعلّم) permanent project instructions

Arabic-first (RTL) educational platform for the Algerian market. One SvelteKit codebase ships to
Web, PWA (iPhone/iPad), Android phone + Android TV (Capacitor) and Windows (Tauri 2).
One shared Supabase backend (Postgres + Auth + Storage + Realtime + Edge Functions).

## 1. Start of every session (mandatory, in this order)

1. Read this file.
2. Read `docs/project/PROGRESS.md` — it names the exact next task.
3. Read `docs/project/IMPLEMENTATION_PLAN.md` for the current phase and its exit criteria.
4. Run `git status` and `git log --oneline -15`.
5. Resume the first unfinished task. Do not re-plan from scratch.

## 2. Source of truth

- `docs/project/*.md` are the reference. Code and docs must never disagree.
- Before implementing a feature: read its entry in `MASTER_PRD.md` + `FEATURES.md`, check
  `SYSTEM_ARCHITECTURE.md` and `DECISIONS.md`, list affected files, implement, test, then update
  `FEATURES.md` (status + files + tests) and `PROGRESS.md`.
- Changing an earlier decision: add a new entry in `DECISIONS.md` (never silently rewrite history),
  then update every doc that references it.

## 3. Architecture rules (do not change without a DECISIONS.md entry)

- Business rules and authorization live in Postgres (RLS + `SECURITY DEFINER` RPC in `supabase/migrations`).
  The UI hiding a button is never a security control.
- Client code talks to the backend only through `src/lib/services/*` modules, which use the driver
  interfaces in `src/lib/services/driver/types.ts` (`Db`, `Auth`, `Files`, `Realtime`, `Functions`).
- Two drivers: `supabase` (production) and `local` (PGlite in the browser running the SAME migrations +
  dev seed). Select with `PUBLIC_BACKEND`. Never fork business logic per driver.
- Helper SQL functions go in schema `private` (not exposed by PostgREST). Public API functions go in
  `public`, return `jsonb`, validate `auth.uid()` and role themselves.
- Server time (`now()`) decides deadlines, subscriptions, game timing. Never trust client clocks.
- No secrets in code, Markdown, or Git. Public client keys go in `.env.local` (gitignored).
  Server secrets go in Supabase Edge Function secrets or the local `.env.local`.
- Never delete a working feature to make a build pass. Fix it, or document why in `DECISIONS.md`.

## 4. Commands

| Task | Command |
|------|---------|
| Install | `pnpm install` |
| Dev (local PGlite backend, no keys needed) | `pnpm dev` |
| Dev against Supabase | set `PUBLIC_BACKEND=supabase` in `.env.local`, then `pnpm dev` |
| Typecheck | `pnpm check` |
| Lint | `pnpm lint` |
| Unit + DB tests (PGlite) | `pnpm test` |
| E2E (Playwright) | `pnpm test:e2e` |
| Everything CI runs | `pnpm verify` |
| Apply migrations to Supabase | `pnpm db:push` (needs `SUPABASE_DB_URL` in `.env.local`) |
| Build web/PWA | `pnpm build` |
| Production bundle guard (no PGlite/demo data, JS budget) | `PUBLIC_BACKEND=supabase pnpm build` then `pnpm check:bundle --production` |
| Android APK | `pnpm android:build` |
| Windows EXE | `pnpm tauri:build` (needs Rust + MSVC) |
| Unified release | `pnpm release -- --platforms web,android,windows` |

## 5. Quality gates (before every commit that closes a task)

`pnpm verify` must pass (typecheck + lint + unit/DB tests). Tests must assert real behaviour —
no always-green tests. Never claim a test passed without running it. Record results in `PROGRESS.md`.

## 6. Conventions

- TypeScript strict. Svelte 5 runes. Shared reactive state in `*.svelte.ts` files.
- CSS: design tokens in `src/lib/design/tokens.css`; use logical properties
  (`margin-inline-start`, `padding-inline`, `inset-inline-end`) — never left/right — so RTL works.
- All user-visible text goes through `t()` (`src/lib/i18n`). Arabic (`ar`) default, French (`fr`) second.
- Migrations: `supabase/migrations/NNNN_name.sql`, append-only. Never edit an applied migration;
  add a new one.
- Commit style: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## 7. Continuing after an interruption

`PROGRESS.md` always ends with a "Next step" section that is specific enough to act on without
re-reading the whole conversation. Update it at the end of every task and commit.
If a `/loop` is running, each iteration must finish one concrete task from `PROGRESS.md`, verify it,
update docs and commit — never loop without progress.
