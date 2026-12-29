import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { setupGuide, setupPrompt } from "./setup";

it("keeps the documented installer in sync with the copied prompt", () => {
  const readme = readFileSync("README.md", "utf8");
  expect(readme).toContain(`[pinned setup guide](${setupGuide})`);
  expect(
    setupPrompt.match(/https:\/\/raw\.githubusercontent\.com\/\S+/g),
  ).toEqual([setupGuide]);
});
