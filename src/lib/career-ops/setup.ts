export const templateRevision = "253bd66fbd562bb6fa5682cef32732bec8ac6369";
export const setupGuide = `https://raw.githubusercontent.com/mkayander/huntscope/${templateRevision}/SETUP.md`;
export const setupPrompt = `Set up or restore my private Career Ops workspace for Huntscope using ${setupGuide}
Use that exact revision of the workspace-template branch. If the raw URL is unavailable, read SETUP.md at the same commit using Git. Preserve existing data, confirm the destination, ask before uploading personal files and verify what was saved. Guide me through any required GitHub sign-in without requesting credentials in chat.`;

// Require a real, installed-client prefill check before enabling either control.
export const launchers = {
  Codex: "codex://new?prompt=",
  Cursor: "https://cursor.com/link/prompt?text=",
};
export const verifiedAgents: (keyof typeof launchers)[] = [];
export function setupLink(agent: keyof typeof launchers) {
  return launchers[agent] + encodeURIComponent(setupPrompt);
}
