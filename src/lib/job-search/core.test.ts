import { parseCsv, csvPreview } from "./csv";
import { applied, decide, localDay, todayItems } from "./actions";
import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import { browserStore } from "./storage";
import { previewBatch } from "./ingest";
import { matchVacancy } from "./matching";
import { workspaceSchema, RevisionConflict, type Workspace } from "./workspace";
const at = "2026-01-01T00:00:00Z";
const v = {
  id: "v",
  source: " Manual ",
  title: "Senior Accountant",
  company: "ABC",
  description: "Excel skills",
  updatedAt: at,
  discoveredAt: at,
};
const p = {
  id: "p",
  roles: ["Accountant"],
  modes: [],
  required: ["Excel"],
  preferred: ["SQL"],
};
const w: Workspace = {
  version: 1,
  id: "real",
  revision: 0,
  profiles: [p],
  vacancies: [v],
  decisions: [
    { profileId: "p", vacancyId: "v", action: "save", decidedAt: at },
  ],
  applications: [{ vacancyId: "v", history: [{ status: "applied", at }] }],
  followUps: [],
};
it("reloads and preserves history across repeat imports", async () => {
  const saved = await browserStore().save(w);
  const second = browserStore();
  const loaded = await second.load(w.id);
  expect(loaded).toEqual(saved);
  expect(
    previewBatch(loaded!.vacancies, [{ ...v, id: "other" }])[0]?.kind,
  ).toBe("duplicate");
  expect(matchVacancy(p, loaded!.vacancies[0]!).result).toBe("Match");
  expect(await second.load(w.id)).toEqual(saved);
});
it("serializes concurrent edits and rejects stale resets and writes after recreation", async () => {
  const db = browserStore();
  const first = await db.save({ ...w, id: "parallel" });
  const results = await Promise.allSettled([
    db.save(first),
    browserStore().save(first),
  ]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  await expect(db.reset(first.id, 1)).rejects.toThrow(RevisionConflict);
  await db.reset(first.id, 2);
  expect(await db.load(first.id)).toBeNull();
  await db.save({ ...w, id: first.id });
  await expect(db.save(first)).rejects.toThrow(RevisionConflict);
  expect(await db.load("unrelated")).toBeNull();
});
it("surfaces quota failures without a partial save", async () => {
  const db = browserStore();
  const saved = await db.save({ ...w, id: "quota" });
  const spy = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementationOnce(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
  try {
    await expect(db.save(saved)).rejects.toThrow("Full");
  } finally {
    spy.mockRestore();
  }
  expect(await db.load(saved.id)).toEqual(saved);
});
it("keeps job IDs and flags similar postings", () => {
  const posts = ["1&utm_source=x", "1", "2"].map((id, i) => ({
    ...v,
    id: String(i),
    url: "https://example.org/?job=" + id,
  }));
  expect(previewBatch([], posts).map((r) => r.kind)).toEqual([
    "new",
    "duplicate",
    "possible",
  ]);
  expect(previewBatch([v], [{ ...v, region: "Berlin" }])[0]?.kind).toBe(
    "possible",
  );
  expect(
    previewBatch(
      [{ ...v, externalId: "A" }],
      [{ ...v, source: "manual", externalId: "A", title: "Changed" }],
    )[0]?.kind,
  ).toBe("duplicate");
  expect(() =>
    previewBatch([], [{ ...v, url: "javascript:void(0)" }]),
  ).toThrow();
});
it("distinguishes missing and conflicting evidence", () => {
  const minimumPay = {
    amount: 2000,
    currency: "EUR",
    period: "month" as const,
  };
  const profile = { ...p, minimumPay };
  for (const pay of [
    undefined,
    { ...minimumPay, currency: "USD" },
    { ...minimumPay, period: "year" as const },
  ]) {
    expect(matchVacancy(profile, { ...v, pay }).result).toBe("Review");
  }
  expect(
    matchVacancy(profile, { ...v, pay: { ...minimumPay, amount: 10 } }).result,
  ).toBe("Exclude");
  expect(matchVacancy({ ...p, roles: ["Developer"] }, v).result).toBe(
    "Exclude",
  );
  expect(matchVacancy(p, { ...v, description: "Excellent" }).result).toBe(
    "Review",
  );
  expect(
    matchVacancy(
      { ...p, roles: ["Developer"], required: ["C++"] },
      { ...v, title: "C++ Developer" },
    ).result,
  ).toBe("Match");
});
it("surfaces unavailable browser storage", async () => {
  vi.stubGlobal("indexedDB", undefined);
  try {
    await expect(browserStore().load("x")).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("reports region and mode evidence and keeps preferences neutral", () => {
  const result = matchVacancy(
    { ...p, region: "Paris", modes: ["remote"] },
    { ...v, region: "Berlin", mode: "onsite" },
  );
  expect(result.result).toBe("Exclude");
  expect(result.reasons).toContainEqual({
    rule: "Region",
    evidence: "Berlin",
    result: "Exclude",
  });
  expect(result.reasons).toContainEqual({
    rule: "Preferred SQL",
    evidence: "No evidence",
    result: "Neutral",
  });
});
it("restores decisions and dates under the current identity after reset", async () => {
  const db = browserStore();
  const saved = await db.save({
    ...w,
    id: "backup-test",
    followUps: [{ id: "f", vacancyId: "v", due: "2026-03-01" }],
  });
  const backup = JSON.stringify(saved);
  await db.reset(saved.id, saved.revision);
  const restored = await db.save({
    ...workspaceSchema.parse(JSON.parse(backup)),
    id: saved.id,
    revision: 0,
  });
  expect(restored).toEqual({ ...saved, revision: 3 });
  expect(() => workspaceSchema.parse({ ...restored, version: 2 })).toThrow();
  expect(await db.load(saved.id)).toEqual(restored);
});

it("maps Unicode CSV headers and preserves line numbers through quoted fields", () => {
  const file = parseCsv(
    'Роль,Company,Notes\r\nAccountant,"ACME, Inc.","Excel\n""Payroll"""\r\nBad,short\nManager,Shop,"unfinished',
  );
  const result = csvPreview(file, ["title", "company", "description"], []);
  expect(result.rows[0]?.vacancy).toMatchObject({
    title: "Accountant",
    company: "ACME, Inc.",
    description: 'Excel\n"Payroll"',
  });
  expect(result.errors).toEqual([
    expect.stringContaining("Line 4 "),
    expect.stringContaining("Line 5 "),
  ]);
});
it("skips unsafe URLs and detects both repeat files and repeated rows", () => {
  const file = parseCsv(
    "url\nhttps://example.com/post\nhttps://example.com/post\njavascript:alert(1)",
  );
  const first = csvPreview(file, ["url"], []);
  expect(first.errors).toHaveLength(1);
  expect(first.rows.map((r) => r.kind)).toEqual(["new", "duplicate"]);
  expect(
    csvPreview(file, ["url"], [first.rows[0]!.vacancy]).rows.map((r) => r.kind),
  ).toEqual(["duplicate", "duplicate"]);
});
it("retains decisions and appointments across reload and prevents multiple applications", async () => {
  const db = browserStore();
  const fresh = { ...w, id: "actions", applications: [], decisions: [] };
  expect(todayItems(fresh, "2026-03-08").newMatches).toHaveLength(1);
  const dismissed = decide(fresh, {
    profileId: p.id,
    vacancyId: v.id,
    action: "dismiss",
    reason: "Hours",
    decidedAt: at,
  });
  expect(todayItems(dismissed, "2026-03-08").newMatches).toHaveLength(0);
  const saved = decide(dismissed, {
    profileId: p.id,
    vacancyId: v.id,
    action: "save",
    decidedAt: at,
  });
  expect(saved.decisions).toHaveLength(1);
  const sent = applied(saved, v.id, at);
  expect(applied(sent, v.id, at)).toBe(sent);
  const record = await db.save({
    ...sent,
    followUps: [{ id: "f", vacancyId: v.id, due: "2026-03-08" }],
  });
  expect(await browserStore().load(record.id)).toEqual(record);
});
it("uses the local date and sorts overdue contacts before today", () => {
  expect(localDay(new Date(2026, 2, 7, 23, 59))).toBe("2026-03-07");
  const day = localDay(new Date(2026, 2, 8, 0, 0));
  const followUps = ["08", "09", "07", "06"].map((id) => ({
    id,
    vacancyId: v.id,
    due: "2026-03-" + id,
    completedAt: id === "06" ? at : undefined,
  }));
  expect(todayItems({ ...w, followUps }, day).due.map((f) => f.id)).toEqual([
    "07",
    "08",
  ]);
  expect(todayItems(w, day)).toEqual({ due: [], saved: [], newMatches: [] });
});
