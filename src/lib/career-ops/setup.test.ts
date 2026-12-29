import { expect, it } from "vitest";
import {
  setupGuide,
  setupPrompt,
  templateRevision,
  setupLink,
  verifiedAgents,
} from "./setup";
it("pins the public installer and encodes the same public prompt once", () => {
  expect(templateRevision).toMatch(/^[a-f0-9]{40}$/);
  expect(setupGuide).toBe(
    "https://raw.githubusercontent.com/mkayander/career-ops-data-template/" +
      templateRevision +
      "/SETUP.md",
  );
  expect(setupPrompt).toContain(setupGuide);
  expect(new URL(setupLink("Codex")).searchParams.get("prompt")).toBe(
    setupPrompt,
  );
  expect(new URL(setupLink("Cursor")).searchParams.get("text")).toBe(
    setupPrompt,
  );
  expect(verifiedAgents).toEqual([]);
});
