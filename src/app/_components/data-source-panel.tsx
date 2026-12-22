"use client";

import { GitHubRepoPanel } from "~/app/_components/github-repo-panel";
import { LocalRepoPanel } from "~/app/_components/local-repo-panel";

export function DataSourcePanel({
  githubConfigured,
}: {
  githubConfigured: boolean;
}) {
  return (
    <div className="grid w-full max-w-4xl min-w-0 grid-cols-1 gap-5 md:grid-cols-2">
      <LocalRepoPanel variant="landing" />
      <GitHubRepoPanel githubConfigured={githubConfigured} />
    </div>
  );
}
