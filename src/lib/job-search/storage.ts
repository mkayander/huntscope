import { createStore, get, update } from "idb-keyval";
import {
  RevisionConflict,
  workspaceSchema,
  type Workspace,
  type WorkspaceStore,
} from "./workspace";

// Keep only the last revision after deletion so stale tabs cannot overwrite a recreated workspace.
type RecordValue = { revision: number; snapshot: Workspace | null };
export function browserStore(): WorkspaceStore {
  const db = createStore("huntscope-standalone", "workspaces");
  async function change(id: string, revision: number, input: Workspace | null) {
    let saved: Workspace | null = null;
    await update<RecordValue>(
      id,
      (current) => {
        if (
          (current?.snapshot ? current.revision : 0) !== revision ||
          (!input && !current?.snapshot)
        )
          throw new RevisionConflict("Reload the workspace before editing.");
        const next = (current?.revision ?? 0) + 1;
        saved = input
          ? workspaceSchema.parse({ ...input, revision: next })
          : null;
        return { revision: next, snapshot: saved };
      },
      db,
    );
    return saved as Workspace | null;
  }
  return {
    async load(id) {
      const row = await get<RecordValue>(id, db);
      return row?.snapshot ? workspaceSchema.parse(row.snapshot) : null;
    },
    async save(input) {
      const w = workspaceSchema.parse(input);
      const result = await change(w.id, w.revision, w);
      if (!result) throw new Error("Missing saved workspace");
      return result;
    },
    async reset(id, revision) {
      await change(id, revision, null);
    },
  };
}
