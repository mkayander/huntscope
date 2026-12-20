import { describe, expect, it } from "vitest";
import { workspaceSchema, type Workspace } from "./workspace";

const at = "2026-03-01T10:00:00Z";
function example(role: string): Workspace {
  return {
    version: 1,
    id: "demo",
    revision: 0,
    profiles: [
      {
        id: "p",
        roles: [role],
        modes: ["remote"],
        required: [],
        preferred: [],
      },
    ],
    vacancies: [
      {
        id: "v",
        source: "manual",
        title: role,
        discoveredAt: at,
        updatedAt: at,
      },
    ],
    decisions: [
      { profileId: "p", vacancyId: "v", action: "save", decidedAt: at },
    ],
    applications: [{ vacancyId: "v", history: [{ status: "applied", at }] }],
    followUps: [{ id: "f", vacancyId: "v", due: "2026-03-08" }],
  };
}
describe("workspace v1", () => {
  it.each(["Developer", "Accountant"])("round trips %s", (role) => {
    const w = example(role);
    expect(workspaceSchema.parse(JSON.parse(JSON.stringify(w)))).toEqual(w);
  });
  const w = example("Teacher");
  it.each([
    { version: 2 },
    { profiles: [] },
    { vacancies: [] },
    { applications: [...w.applications, ...w.applications] },
    { followUps: [{ id: "f", vacancyId: "v", due: "2026-02-29" }] },
  ])("rejects invalid overrides %j", (patch) => {
    expect(workspaceSchema.safeParse({ ...w, ...patch }).success).toBe(false);
  });
});
