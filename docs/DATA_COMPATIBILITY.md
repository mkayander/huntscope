# Career-ops data compatibility

Huntscope can open either a full career-ops project or a companion data
repository. This document describes the supported layouts and read-only access.

## Layout resolution

Huntscope looks for tracker files in this order:

1. `data/applications.md`
2. `applications.md`
3. `data/pipeline.md`
4. `pipeline.md`

If the repository root contains a `.career-ops-data` file, its first line may
point to a repository-relative data root. Absolute paths and paths containing a
`..` segment are rejected. All tracker, report, and output paths are then
resolved below that data root.

The local folder preview uses the same layout resolution as the dashboard.
Refresh rereads the full dashboard, including pipeline-only changes.

A directory can also be recognized from known files in `data/`, including
`scan-history.tsv`, `scan-runs.tsv`, `follow-ups.md`, `blacklist.md`,
`salary-observations.tsv`, and `assessments.tsv`.

## Applications table

The applications table must contain `#`, `Company`, and `Role` columns.
Huntscope recognizes the following columns by header name (English labels plus
career-ops localized aliases such as Spanish `Empresa` / `Puesto` / `Estado` and
English variants `Position` / `Stage` / `Link`):

- `#`
- `Date`
- `Company`
- `Via`
- `Role`
- `Location`
- `Score`
- `Status`
- `PDF`
- `Report`
- `Notes`
- `URL`

Columns may be reordered. The optional `Via` column is displayed only when at
least one row has a meaningful value.

## Pipeline

Pending and processed headings are recognized in English, Spanish, German, and
French:

| Language | Pending      | Processed     |
| -------- | ------------ | ------------- |
| English  | `Pending`    | `Processed`   |
| Spanish  | `Pendientes` | `Procesadas`  |
| German   | `Offen`      | `Verarbeitet` |
| French   | `En attente` | `Traitées`    |

Pending sections may use plain URL lines, fenced code blocks, or checklist rows
(`- [ ] url | company | title | …`).

## Read-only access

The dashboard requests read access to a local folder or reads files through the
GitHub App. Make tracker and pipeline changes in Career Ops. Refresh the folder
or reload the repository data to see those changes in Huntscope.

## Standalone JSON backups

Browser workspaces are separate from repository files. Existing version 1 backups still load. The first profile is active. Profile fields `name`, `blocked` and `excluded`, and vacancy fields `label`, `notes` and `publishedAt`, are optional. Older builds with strict validation may reject backups containing new fields. Keep an original export when changing versions. Personal labels and notes are included in plain text. Discovery feed caches and filter preferences are excluded.

## Companion workspace checks

Use the private parent folder containing data/applications.md. The ignored tooling checkout uses its own .career-ops-data marker pointing to the parent. Huntscope deliberately does not follow a marker outside the selected folder.

For a new pin, compare the raw guide with the detached installer checkout and run its integration suite with TEST_UPSTREAM=1. Verify visibility, caller-selected origin, empty starter, restoration, repeat import, migration and the private save path. Record live and simulated checks separately. Keep released commits reachable on the main branch of mkayander/career-ops-data-template.

Run scripts/check-workspace.py with SITE and CHROMIUM as for the standalone tests. Set SYNTHETIC_DATA to the restored test data folder and SYNTHETIC_COMPANY to the expected unique company name (default Example1). Never pass a personal data directory. This exercises the landing page, isolated browser filesystem, denied clipboard, manual copy, empty and populated trackers. Native launchers stay disabled until a real installed client has correctly prefilled the prompt without submitting it. Capture the client version, missing-handler fallback and exact prompt comparison before adding it to verifiedAgents.
