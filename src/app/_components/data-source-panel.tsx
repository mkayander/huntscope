"use client";

import { GitHubRepoPanel } from "~/app/_components/github-repo-panel";
import { LocalRepoPanel } from "~/app/_components/local-repo-panel";

export function DataSourcePanel({
  githubConfigured,
}: {
  githubConfigured: boolean;
}) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <LocalRepoPanel variant="landing" />
      <GitHubRepoPanel githubConfigured={githubConfigured} />
    </div>
  );
}
