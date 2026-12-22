import { describe, it, expect } from "vitest";
import {
  workspaceSchema,
  type Workspace,
  type Vacancy,
  type SearchProfile,
} from "./workspace";
import { matchVacancy } from "./matching";
import { activity, boardRows, move } from "./workflow";
import { batch, ranked } from "./sources/discovery";
import { parsePage } from "./sources/arbeitnow";
import { parseRemote } from "./sources/remotive";

const at = "2026-03-08T12:00:00.000Z";
const profile: SearchProfile = {
  id: "p",
  roles: ["Designer"],
  required: ["Figma"],
  preferred: ["Sketch"],
  modes: [],
};
const job: Vacancy = {
  id: "j",
  title: "Designer",
  description: "Figma",
  company: "Studio",
  updatedAt: at,
  discoveredAt: at,
  source: "manual",
};
const w: Workspace = {
  version: 1,
  id: "test",
  revision: 0,
  profiles: [profile],
  vacancies: [job, { ...job, id: "k", title: "Teacher" }],
  applications: [],
  decisions: [
    { vacancyId: "j", profileId: "p", action: "save", decidedAt: at },
  ],
  followUps: [],
};

describe("Daily workflow", () => {
  it("loads old records, keeps optional fields through backup restore and ignores notes in matching", () => {
    expect(workspaceSchema.parse(w)).toEqual(w);
    const data = {
      ...w,
      profiles: [
        {
          ...profile,
          blocked: ["Other"],
          excluded: ["contract"],
          name: "Career",
        },
      ],
      vacancies: [{ ...job, notes: "Sketch" }],
    };
    const restored = workspaceSchema.parse(JSON.parse(JSON.stringify(data)));
    expect(restored).toEqual(data);
    expect(matchVacancy(profile, restored.vacancies[0]!).score).toBe(67);
  });
  it("honors exact company exclusions and whole keyword exclusions", () => {
    const rules = { ...profile, blocked: ["studio"], excluded: ["intern"] };
    expect(matchVacancy(rules, job)).toMatchObject({
      result: "Exclude",
      score: 0,
    });
    expect(
      matchVacancy(rules, {
        ...job,
        company: "Studio A",
        description: "Figma internal Sketch",
      }),
    ).toMatchObject({ score: 100, result: "Match" });
    expect(
      matchVacancy(rules, {
        ...job,
        company: "Other",
        title: "Designer Intern",
      }).score,
    ).toBe(0);
    expect(
      matchVacancy(profile, { ...job, description: "Sketch" }),
    ).toMatchObject({ score: 67, result: "Review" });
  });
  it("ranks within a fit group and detects possible cross-feed repeats", () => {
    const first = {
      ...job,
      source: "arbeitnow",
      url: "https://www.arbeitnow.com/jobs/1",
    };
    const second = {
      ...job,
      id: "r",
      source: "remotive",
      description: "Figma Sketch",
      url: "https://remotive.com/remote-jobs/123",
    };
    const rows = ranked({ ...w, vacancies: [] }, [
      first,
      second,
      { ...first, id: "again", url: first.url + "?utm_source=ref" },
    ]);
    expect(rows.map((r) => r.vacancy.id)).toEqual(["r", "j"]);
    expect(rows[0]?.kind).toBe("possible");
    expect(
      batch({ ...w, vacancies: [] }, [first, second], [second.id]).fresh,
    ).toBe(1);
  });
  it("keeps decisions profile-specific and a single append-only history per job", () => {
    expect(boardRows(w).map((r) => r.stage)).toEqual(["Saved"]);
    const other = { ...w, profiles: [{ ...profile, id: "second" }, profile] };
    expect(boardRows(other)).toEqual([]);
    const next = move(w, ["j", "j", "invalid"], "Applied", at);
    expect(
      boardRows({ ...other, applications: next.applications })[0]?.stage,
    ).toBe("Applied");
    const bulk = move(next, ["j", "k"], "Interview", at);
    const repeated = move(bulk, ["j", "k"], "Interview", at);
    expect(repeated).toEqual(bulk);
    expect(repeated.applications[0]?.history.map((h) => h.status)).toEqual([
      "Applied",
      "Interview",
    ]);
    expect(w.applications).toHaveLength(0);
    expect(workspaceSchema.parse(repeated)).toEqual(repeated);
  });
  it("counts milestones once across local calendar boundaries", () => {
    const yesterday = new Date(2026, 2, 7, 23, 59).toISOString();
    const today = new Date(2026, 2, 8, 0, 1).toISOString();
    const old = new Date(2026, 2, 1, 23, 59).toISOString();
    let a = move(w, ["j"], "Applied", old);
    a = move(a, ["j"], "Interview", yesterday);
    a = move(a, ["j"], "Offer", today);
    a = move(a, ["j"], "Interview", today);
    const counts = activity(a, "2026-03-08");
    expect(counts[0]).toMatchObject({ today: 0, week: 0 });
    expect(counts[1]).toMatchObject({ today: 0, week: 1 });
    expect(counts[2]).toMatchObject({ today: 1, week: 1 });
  });
  it("distinguishes publication from local discovery", () => {
    const data = {
      slug: "demo",
      company_name: "Acme",
      title: "Designer",
      url: "https://www.arbeitnow.com/jobs/demo",
      created_at: 1704067200,
    };
    const local = parsePage({ data: [data], links: { next: null } }, 1, at);
    const remote = parseRemote(
      {
        jobs: [
          {
            ...data,
            id: 1,
            url: "https://remotive.com/remote-jobs/demo",
            publication_date: "2024-01-01T00:00:00",
          },
        ],
      },
      at,
    );
    for (const feed of [local, remote])
      expect(feed.vacancies[0]).toMatchObject({
        publishedAt: "2024-01-01T00:00:00.000Z",
        discoveredAt: at,
      });
  });
});
it("keeps labels private to the display and validates backups", () => {
  const link = { ...job, title: undefined, url: "https://example.org/a" };
  const labeled = { ...link, label: "Designer" };
  expect(matchVacancy(profile, labeled)).toEqual(matchVacancy(profile, link));
  expect(
    workspaceSchema.parse(
      JSON.parse(JSON.stringify({ ...w, vacancies: [labeled] })),
    ).vacancies[0]?.label,
  ).toBe("Designer");
  expect(
    workspaceSchema.safeParse({
      ...w,
      vacancies: [{ ...link, label: " ".repeat(2) }],
    }).success,
  ).toBe(false);
});
import { todayItems } from "./actions";
it("prioritizes contacts over active profile saves and hides applications", () => {
  const day = "2026-03-08";
  expect(todayItems(w, day).saved).toEqual([job]);
  expect(
    todayItems(
      { ...w, followUps: [{ vacancyId: "j", id: "a", due: day }] },
      day,
    ).saved,
  ).toEqual([]);
  expect(todayItems(move(w, ["j"], "Interview", at), day).saved).toEqual([]);
  expect(
    todayItems({ ...w, profiles: [{ ...profile, id: "b" }, profile] }, day)
      .saved,
  ).toEqual([]);
});
import { suggestedDate } from "./actions";
it("suggests seven local days including month and DST changes only while actionable", () => {
  const app = move(
    w,
    ["j"],
    "Applied",
    new Date(2026, 2, 4, 23, 30).toISOString(),
  );
  const day = "2026-03-11";
  expect(suggestedDate(app, "j", day)).toBe(day);
  expect(suggestedDate(app, "j", "2026-03-12")).toBeUndefined();
  expect(
    suggestedDate(
      move(w, ["j"], "Applied", new Date(2026, 0, 31, 12).toISOString()),
      "j",
      "2026-01-31",
    ),
  ).toBe("2026-02-07");
  for (const stage of ["Rejected", "Accepted", "Declined"] as const)
    expect(
      suggestedDate(move(app, ["j"], stage, at), "j", day),
    ).toBeUndefined();
  for (const completedAt of [undefined, at])
    expect(
      suggestedDate(
        {
          ...app,
          followUps: [{ vacancyId: "j", id: "x", due: day, completedAt }],
        },
        "j",
        day,
      ),
    ).toBeUndefined();
});
