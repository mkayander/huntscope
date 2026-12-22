import { expect, it, vi } from "vitest";
import { fetchCareerOpsRepoData } from "./client";
import { parseCareerOpsRepoData } from "~/lib/career-ops/parse-repo-data";

const repo = { fullName: "sample/private", owner: "sample", name: "private" };
const header =
  "# Applications\n\n| # | Date | Company | Via | Role | Location | Score | Status | PDF | Report | Notes | URL |\n|---|------|---------|-----|------|----------|-------|--------|-----|--------|-------|-----|\n";
let tracker = header;
vi.mock("./config", () => ({ isGitHubAppConfigured: () => true }));
vi.mock("./installation-store", () => ({
  getInstallationConnection: () => ({
    installationId: 1,
    repositories: [repo],
  }),
}));
vi.mock("./api", () => ({
  readRepositoryFile: (_id: number, _repo: string, p: string) =>
    p === "data/applications.md"
      ? tracker
      : p === "data/pipeline.md"
        ? "# Pipeline\n\n## Pending\n\nhttps://example.org/1\n\n## Processed\n"
        : null,
  listRepositoryContents: () => [],
  getRepositoryDefaultBranch: () => "main",
}));
it("opens an empty or populated companion via the read-only installation", async () => {
  const load = async () =>
    parseCareerOpsRepoData(await fetchCareerOpsRepoData(repo, "user"));
  expect((await load()).applications).toEqual([]);
  tracker =
    header +
    "| 1 | 2026-03-01 | Example1 | — | Designer | — | N/A | Applied | ❌ | — | imported | [example.org](https://example.org/1) |\n";
  const parsed = await load();
  expect(parsed.applications[0]?.company).toBe("Example1");
  expect(parsed.pipeline?.pendingCount).toBe(1);
  await expect(
    fetchCareerOpsRepoData({ ...repo, fullName: "denied/repo" }, "user"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});
