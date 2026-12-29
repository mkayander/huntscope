# Huntscope

[Open Huntscope](https://huntscope.vercel.app) to see your existing Career Ops applications, scores and pipeline. Open the **data folder** in desktop Chrome or Edge without signing in. For GitHub, sign in and authorize the GitHub App on the selected repository. GitHub reads pass through the Huntscope server. Both dashboard sources are read-only. Edit files in Career Ops and refresh the dashboard.

## Keep data across agent sessions

Choose **Copy setup prompt** on the homepage. Paste it into a coding agent in a POSIX environment (WSL on Windows) with Git, Node 24, npm and authenticated GitHub CLI access. The [pinned setup guide](https://raw.githubusercontent.com/mkayander/career-ops-data-template/84f8ee6dfa5658c2075c04253e5cd5a527b24f7f/SETUP.md) covers a new private workspace, a fresh clone, migration from inline storage and the cloud path. If your cloud environment needs a repository first, [create a workspace from the template](https://github.com/mkayander/career-ops-data-template/generate), select **Private**, open the generated checkout and paste the same prompt.

The [starter template](https://github.com/mkayander/career-ops-data-template) has an independent history. Never fork the public repo for personal data. The installer uses a separate private origin. It checks visibility and asks the agent to obtain your approval for uploads. Review the selected files. Ignored documents and pending branch changes do not automatically follow you between machines. Career Ops handles personalization and job search.

## Browser-only search

Use the separate [standalone search](./docs/STANDALONE.md) to compare jobs and track applications in this browser without signing in. Its backup is independent of the Career Ops folder.

See the [proposed development strategy (RU)](./docs/STRATEGY.ru.md) for the path to standalone job-search automation.

## Features

- **GitHub App integration** — Connect specific repositories without granting broad OAuth `repo` scope
- **Local folder support** — Open a career-ops folder from disk using the File System Access API (Chrome/Edge)
- **PWA** — Install as a progressive web app for improved disk access persistence
- **Dashboard** — Visualize career-ops data with charts and metrics

## Getting Started

### Prerequisites

- Node.js 24+
- pnpm

### Environment Variables

Copy `.env.example` to `.env` and configure as needed. GitHub integration is optional — the app works with local folders without any GitHub credentials.

| Variable                 | Required           | Description                                        |
| ------------------------ | ------------------ | -------------------------------------------------- |
| `BETTER_AUTH_SECRET`     | For sign-in        | Secret for session encryption                      |
| `BETTER_AUTH_URL`        | For sign-in        | Base URL of the app (e.g. `http://localhost:3000`) |
| `GITHUB_CLIENT_ID`       | For GitHub sign-in | OAuth App client ID                                |
| `GITHUB_CLIENT_SECRET`   | For GitHub sign-in | OAuth App client secret                            |
| `GITHUB_APP_ID`          | For repo access    | GitHub App ID                                      |
| `GITHUB_APP_PRIVATE_KEY` | For repo access    | GitHub App private key (PEM)                       |
| `GITHUB_APP_SLUG`        | For repo access    | GitHub App slug (used in install URL)              |

### Development

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Vercel Deployment

To sync environment variables to Vercel:

```bash
pnpm vercel:env
```

## GitHub Setup

1. Create a **GitHub OAuth App** for user sign-in (scopes: `read:user`, `user:email` only).
2. Create a **GitHub App** for repository access with read permissions on repository contents.
3. Set the App **Setup URL** to `{BETTER_AUTH_URL}/api/github/install/callback` and enable **Redirect on update** so GitHub returns users to Huntscope after install. See [GitHub's setup URL docs](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/about-the-setup-url).
4. If GitHub shows the installation settings page instead, return to Huntscope — the app will automatically link an existing installation when you are signed in.
5. Configure the environment variables listed above.

## Local Repository

On supported browsers (Chrome, Edge), use the folder picker on the landing page to open a local career-ops directory. Install the PWA for better persistence of folder access across sessions.

Huntscope supports full career-ops projects, companion data repositories, root-level legacy trackers, and repository-relative `.career-ops-data` roots. See the [data compatibility guide](./docs/DATA_COMPATIBILITY.md) for supported layouts and read-only access.

## Scripts

| Command           | Description              |
| ----------------- | ------------------------ |
| `pnpm dev`        | Start development server |
| `pnpm build`      | Production build         |
| `pnpm check`      | Lint and typecheck       |
| `pnpm vercel:env` | Sync env vars to Vercel  |
