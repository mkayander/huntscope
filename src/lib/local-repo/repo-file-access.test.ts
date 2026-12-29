import { describe, expect, it, vi } from "vitest";
import { readLocalRepoFile } from "~/lib/local-repo/repo-file-access";

describe("readLocalRepoFile", () => {
  it.each([
    ["report.md", "utf-8", "hello"],
    ["attachment.pdf", "base64", "aGVsbG8="],
  ])(
    "opens %s without creating any files or folders",
    async (name, encoding, content) => {
      const getFileHandle = vi.fn(async () => ({
        getFile: async () => new File(["hello"], name),
      }));
      const getDirectoryHandle = vi.fn(async () => ({ getFileHandle }));
      const root = {
        getDirectoryHandle,
      } as unknown as FileSystemDirectoryHandle;
      const file = await readLocalRepoFile(root, "reports/" + name);
      expect(file).toMatchObject({ encoding, content });
      expect(getDirectoryHandle).toHaveBeenCalledExactlyOnceWith("reports");
      expect(getFileHandle).toHaveBeenCalledExactlyOnceWith(name);
    },
  );
  it("does not create missing artifacts", async () => {
    const getFileHandle = vi
      .fn()
      .mockRejectedValue(new DOMException("missing", "NotFoundError"));
    const root = { getFileHandle } as unknown as FileSystemDirectoryHandle;
    expect(await readLocalRepoFile(root, "missing.md")).toBeNull();
    expect(getFileHandle).toHaveBeenCalledExactlyOnceWith("missing.md");
  });
});
