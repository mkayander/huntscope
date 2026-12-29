# Contributing to Huntscope

## Setup

Requirements:

- Node.js 24
- pnpm (the pinned version is declared in `package.json`)

```bash
pnpm install --frozen-lockfile
pnpm dev
```

GitHub credentials are optional for local-folder development. Copy
`.env.example` to `.env` only when testing authentication or GitHub repository
connections.

## Before opening a pull request

Run the same checks as CI:

```bash
pnpm check
pnpm test
pnpm build
```

Add tests for behavior changes. Prefer representative career-ops Markdown
fixtures over tests that only restate constants or TypeScript-enforced shapes.

## Data compatibility changes

Parser, serializer, layout, and artifact-path changes should:

1. Preserve existing data that Huntscope does not own.
2. Cover both standard `data/` and root-level legacy layouts.
3. Cover `.career-ops-data` roots when paths are involved.
4. Preserve localized pipeline headings and CRLF line endings when writing.
5. Update `docs/DATA_COMPATIBILITY.md` when the supported contract changes.

Reusable fixtures live under `fixtures/`. Keep them free of personal or secret
data.

## Workspace smoke test for coding agents

Run this in a clean checkout with Node 24 and the pinned pnpm version. Leave
GitHub credentials, personal workspaces and local environment files out of the
checkout. Stop other Next.js processes in this checkout first because the test
rebuilds `.next`.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --only-shell chromium
pnpm test:workspace
```

On a minimal Linux runner, use `pnpm exec playwright install --with-deps --only-shell chromium`
for the installation step if system package installation is permitted. Once the
dependencies and browser are present, repeat just `pnpm test:workspace`. The
ordinary `pnpm test` suite remains browser-independent.

The suite starts a production build on a temporary loopback port and launches
headless Chromium. Each source gets an isolated browser context with service
workers disabled and external HTTP requests blocked. Both read the same
synthetic Markdown under `tests/workspace/fixture/data`.

- **Local folder** simulates denied access, retries with a temporary Chromium
  directory and restores the saved directory handle after reload. It covers
  standard, root-level and marker-based layouts, external edits, refresh and
  reconnecting to an empty folder.
- **GitHub** sends the browser's tRPC requests through the real router in the
  test process. Session, installation storage, selection cookie and GitHub API
  calls are simulated. A separate check expects `FORBIDDEN` for another repo.
- **Dashboard** must show one Moonrise QA application and one pending Daybreak
  QA item before and after reload for each source at 1440 × 900, 390 × 844 and
  320 × 844. With both sources connected, keyboard navigation must respect the
  chosen card and preserve the source on reload.

Report the commit, test result and the two `dashboard ms` measurements as
mocked browser evidence. Timing starts at the successful open action and ends
after the tracker and pipeline checks. Do not mark live GitHub authorization,
native picker permissions, remote sync or deployed-site checks complete based
on this suite. To add cases, use synthetic fixtures and assertions in
`tests/workspace/dashboard.test.ts`. Do not add a production authentication
bypass or point tests at a personal directory.
