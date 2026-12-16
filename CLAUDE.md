# CLAUDE.md — Ta3lim (تعلّم) permanent project instructions

Arabic-first (RTL) educational platform for the Algerian market. One SvelteKit codebase ships to
Web, PWA (iPhone/iPad), Android phone + Android TV (Capacitor) and Windows (Tauri 2).
One shared Supabase backend (Postgres + Auth + Storage + Realtime + Edge Functions).

## 1. Start of every session (mandatory, in this order)

1. Read this file.
2. Run `git pull --rebase origin main` (another agent may have pushed; see §8), then `git status`
   and `git log --oneline -15`.
3. Read `docs/project/PROGRESS.md` — it names the exact next task.
4. Read `docs/project/IMPLEMENTATION_PLAN.md` for the current phase and its exit criteria.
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
no always-green tests. Never claim a test passed without running it. Record results in `PROGRESS.md`. Then commit and push
to `origin main` (§8).

## 6. Conventions

- TypeScript strict. Svelte 5 runes. Shared reactive state in `*.svelte.ts` files.
- CSS: design tokens in `src/lib/design/tokens.css`; use logical properties
  (`margin-inline-start`, `padding-inline`, `inset-inline-end`) — never left/right — so RTL works.
- All user-visible text goes through `t()` (`src/lib/i18n`). Arabic (`ar`) default, French (`fr`) second.
- Migrations: `supabase/migrations/NNNN_name.sql`, append-only. Never edit an applied migration;
  add a new one. A migration that creates or replaces a function in `public` ends with
  `select private.apply_api_grants();` (D-049): visitors (`anon`) may call only the allowlist that
  `tests/db/migrations.test.ts` checks.
- RLS policies (D-050): write `(select auth.uid())` and `(select private.is_admin())`, never the
  bare call; one permissive policy per table, role and action (split `FOR ALL` writes); an index
  for every foreign key. `tests/db/rls.test.ts` checks all three.
- Commit style: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## 7. Continuing after an interruption

`PROGRESS.md` always ends with a "Next step" section that is specific enough to act on without
re-reading the whole conversation. Update it at the end of every task, commit and push.
If a `/loop` is running, each iteration must finish one concrete task from `PROGRESS.md`, verify it,
update docs, commit and push — never loop without progress.

## 8. Several agents, one workflow

The owner alternates between Claude Code on their PC and other AI agents (for example «دويت») while
one tool's usage limit recharges. Every agent follows this file exactly; `AGENTS.md` routes other
tools here. When §1, §5, §7 or §8 change, update `AGENTS.md` in the same commit (D-047).

- **The loop.** Work without waiting for the owner, one task at a time from `PROGRESS.md`
  «الخطوة التالية المحددة»: implement → test → `pnpm verify` → update `FEATURES.md` + `PROGRESS.md`
  → commit → push to `origin main`. Do not ask for confirmation. Stop only when every completion
  criterion is met, or a step needs a key or account only the owner can provide: document it in
  `PROGRESS.md` and continue with another task.
- **Owner first.** A task the owner gives in chat comes before the plan; `PROGRESS.md` item 1 says
  what the owner currently wants. Talk to the owner in Arabic, briefly.
- **GitHub `main` is the hand-over point.** Pull before starting, push after every task. Never
  force-push or rewrite history. A tool that can only push a branch opens a pull request to `main`
  and records it in `PROGRESS.md`; the next agent asks the owner before merging it.
- **Usage hand-off.** Check the plan usage between tasks and before any long step (Claude Code:
  `get_usage`). When the 5-hour or the weekly limit reaches 95%: start nothing new, finish or
  safely park the current step, make «الخطوة التالية المحددة» specific enough to continue without
  the conversation, commit, push, stop any auto-resume schedule, and tell the owner that the
  repository is ready for the other agent.
- **Same safety rules everywhere (§3).** No secrets in Git; each machine keeps its own gitignored
  `.env.local`. Dev and tests need no keys (`PUBLIC_BACKEND=local`). Use only the Ta3lim Supabase
  project recorded in `DECISIONS.md` D-046; never run SQL or migrations against any other project.
