export const templateRevision = "84f8ee6dfa5658c2075c04253e5cd5a527b24f7f";
export const setupGuide = `https://raw.githubusercontent.com/mkayander/career-ops-data-template/${templateRevision}/SETUP.md`;
export const setupPrompt = `Set up or restore my private Career Ops workspace for Huntscope using ${setupGuide}
If raw access fails, read SETUP.md at that exact commit from https://github.com/mkayander/career-ops-data-template.git using Git. If the current checkout has one verified private origin and matches this workspace, restore it locally without asking. Ask if the destination is ambiguous or before creating a private repository. Preserve existing data, confirm the destination before any upload, ask before uploading personal files and verify what was saved. Guide me through any required GitHub sign-in without requesting credentials in chat.`;

// Require a real, installed-client prefill check before enabling either control.
export const launchers = {
  Codex: "codex://new?prompt=",
  Cursor: "https://cursor.com/link/prompt?text=",
};
export const verifiedAgents: (keyof typeof launchers)[] = [];
export function setupLink(agent: keyof typeof launchers) {
  return launchers[agent] + encodeURIComponent(setupPrompt);
}
