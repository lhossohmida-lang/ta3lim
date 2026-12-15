# AGENTS.md — Ta3lim (تعلّم)

Instructions for every AI coding agent that works on this repository: Claude Code, «دويت», or any
other tool. The owner switches between agents when one tool's usage limit runs out, so every agent
must work the same way.

**`CLAUDE.md` is the single source of truth.** Read it in full before anything else and follow
every rule in it as if it were written for you. This file repeats the working loop so that no
tool misses it. If the two ever disagree, `CLAUDE.md` wins.

## The loop (identical for every agent)

1. `git pull --rebase origin main`, then `git status` and `git log --oneline -15`. If another
   agent left an open pull request, ask the owner before merging it.
2. Read `docs/project/PROGRESS.md`. Its last section «الخطوة التالية المحددة» names the exact next
   task and what the owner currently wants first. Then read `docs/project/IMPLEMENTATION_PLAN.md`.
3. Resume the first unfinished task. Do not re-plan. A task the owner gives in chat comes first.
4. For each task: read its entry in `docs/project/MASTER_PRD.md` and `FEATURES.md`, check
   `SYSTEM_ARCHITECTURE.md` and `DECISIONS.md` → implement → test for real → `pnpm verify` →
   update `FEATURES.md` and `PROGRESS.md` (keep «الخطوة التالية المحددة» specific) → Conventional
   Commit → push to `origin main`.
5. Keep going task by task without asking for confirmation. Blocked on a key or account only the
   owner can provide: write it in `PROGRESS.md` and continue with another task.
6. When your usage limit (5-hour or weekly) reaches 95%: start nothing new, park the current step
   safely, update `PROGRESS.md`, commit, push, and tell the owner the repository is ready for the
   other agent.

## Never

- Commit secrets. `.env.local` is gitignored; dev and tests need no keys (`PUBLIC_BACKEND=local`).
- Force-push or rewrite history.
- Touch any Supabase project other than the Ta3lim one recorded in `docs/project/DECISIONS.md` (D-046).
- Put demo data in production, or rely on hidden buttons for authorisation.
- Delete a working feature to make a build pass.

Talk to the owner in Arabic.
