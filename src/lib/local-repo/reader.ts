import { resolveLocalLayout } from "~/lib/local-repo/load-career-ops-data";
import { asLocalDirectoryHandle } from "~/lib/local-repo/file-system-types";

export type LocalRepoPreview = {
  directoryName: string;
  filePath: string;
  preview: string | null;
  lastRefreshedAt: string;
  source: "directory" | "launched-file";
};

export async function readLocalRepoPreview(
  directoryHandle: FileSystemDirectoryHandle,
): Promise<LocalRepoPreview> {
  const layout = await resolveLocalLayout(directoryHandle);
  const content = layout.applicationsMarkdown ?? layout.pipelineMarkdown;
  const filePath =
    layout.applicationsMarkdown === null && layout.pipelineMarkdown !== null
      ? layout.pipelinePath
      : layout.applicationsPath;

  return {
    directoryName: directoryHandle.name,
    filePath,
    preview: content ? content.split("\n").slice(0, 5).join("\n") : null,
    lastRefreshedAt: new Date().toISOString(),
    source: "directory",
  };
}

export async function readLaunchedFilePreview(
  fileHandle: FileSystemFileHandle,
): Promise<LocalRepoPreview> {
  const file = await fileHandle.getFile();
  const content = await file.text();

  return {
    directoryName: fileHandle.name,
    filePath: fileHandle.name,
    preview: content.split("\n").slice(0, 5).join("\n"),
    lastRefreshedAt: new Date().toISOString(),
    source: "launched-file",
  };
}

export async function ensureReadPermission(
  directoryHandle: FileSystemDirectoryHandle,
) {
  const handle = asLocalDirectoryHandle(directoryHandle);
  const currentPermission = await handle.queryPermission({
    mode: "read",
  });

  if (currentPermission === "granted") {
    return true;
  }

  const requestedPermission = await handle.requestPermission({
    mode: "read",
  });

  return requestedPermission === "granted";
}
