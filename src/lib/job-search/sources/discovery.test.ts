import { expect, it } from "vitest";
import { batch, bookmark, ranked, retryAt } from "./discovery";
import { FeedError } from "./arbeitnow";
import type { Workspace } from "../workspace";
const at = new Date(0).toISOString();
const job = {
  id: "j",
  externalId: "abc",
  source: "arbeitnow",
  title: "Accountant",
  url: "https://www.arbeitnow.com/jobs/abc",
  description: "payroll",
  updatedAt: at,
  discoveredAt: at,
};
const w: Workspace = {
  version: 1,
  id: "personal",
  revision: 0,
  profiles: [
    {
      id: "p",
      roles: ["Accountant"],
      modes: [],
      preferred: [],
      required: ["payroll"],
    },
  ],
  vacancies: [],
  applications: [],
  decisions: [],
  followUps: [],
};
it("deduplicates across refreshes and preserves manual decisions", () => {
  const a = batch(w, [job, job], []);
  expect(a).toMatchObject({ fresh: 1, repeats: 1 });
  expect(batch(w, [job], a.ids)).toMatchObject({ fresh: 0, repeats: 1 });
  const saved = bookmark(w, job);
  expect(saved.vacancies[0]?.description).toBeUndefined();
  saved.decisions.push({
    profileId: "p",
    vacancyId: "j",
    action: "dismiss",
    decidedAt: at,
  });
  expect(bookmark(saved, job)).toBe(saved);
  expect(ranked(saved, [job])).toEqual([]);
  expect(saved.decisions).toHaveLength(1);
});
it("sorts by profile fit, supports empty results and changed criteria", () => {
  const other = {
    ...job,
    id: "2",
    title: "Teacher",
    url: job.url + "2",
    externalId: "other",
  };
  expect(ranked(w, [other, job])[0]?.vacancy.id).toBe("j");
  expect(ranked(w, [])).toEqual([]);
  expect(ranked({ ...w, profiles: [] }, [job])).toEqual([]);
});
it("honors both retry header formats and conservative minimum delays", () => {
  expect(retryAt(new FeedError("rate-limit", 429, "7200"), 0)).toBe(7200000);
  expect(retryAt(new FeedError("rate-limit", 429, null), 0)).toBe(3600000);
  expect(
    retryAt(new FeedError("http", 503, new Date(120000).toUTCString()), 0),
  ).toBe(120000);
  expect(retryAt(new FeedError("network"), 0)).toBe(60000);
});
it("resolves exact URLs to local IDs and shares applications but not decisions", () => {
  const other = { ...w.profiles[0]!, id: "b" };
  const a: Workspace = {
    ...w,
    profiles: [w.profiles[0]!, other],
    vacancies: [{ ...job, id: "local", source: "manual", notes: "private" }],
    decisions: [
      { vacancyId: "local", profileId: "p", action: "dismiss", decidedAt: at },
    ],
  };
  const b = { ...a, profiles: [other, w.profiles[0]!] };
  expect(ranked(a, [job])).toEqual([]);
  const rows = ranked(b, [job, { ...job, id: "another" }]);
  expect(rows.map((r) => r.vacancy.id)).toEqual(["local"]);
  expect(bookmark(b, rows[0]!.vacancy)).toBe(b);
  expect(
    ranked(
      {
        ...b,
        applications: [
          { vacancyId: "local", history: [{ status: "Applied", at }] },
        ],
      },
      [job],
    ),
  ).toEqual([]);
  expect(ranked(b, [job])).toHaveLength(1);
});
