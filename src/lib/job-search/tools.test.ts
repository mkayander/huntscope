import { expect, it, vi } from "vitest";
import { calendarEvent, makeDraft } from "./tools";
import { parseRemote } from "./sources/remotive";
import { matchVacancy } from "./matching";
import { previewBatch } from "./ingest";
const at = new Date(0);
it("exports an all-day reminder with a stable safe UID across reschedules", () => {
  const f = {
    id: "ñ".repeat(35) + "\r\nATTENDEE:bad",
    due: "2026-03-08",
    vacancyId: "secret",
  };
  const first = calendarEvent(f, at);
  const uid = (s: string) =>
    s
      .replaceAll("\r\n ", "")
      .split("\r\n")
      .find((x) => x.startsWith("UID:"));
  expect(uid(first)).toBe(
    uid(calendarEvent({ ...f, due: "2026-03-09" }, new Date())),
  );
  expect(first).toContain("DTSTART;VALUE=DATE:20260308");
  expect(first).not.toMatch(/secret|ATTENDEE/);
  expect(first.split("\r\n").every((x) => x.length <= 75)).toBe(true);
});
it("requires approval and all facts, handles failures, and works offline", async () => {
  const input = {
    role: "Designer",
    interest: "I love drawing.",
    experience: "I drew a map.",
  };
  const mock = vi.fn().mockRejectedValue(new Error("offline"));
  await expect(makeDraft(input, false, mock)).rejects.toThrow();
  await expect(
    makeDraft({ ...input, role: " " }, true, mock),
  ).rejects.toThrow();
  expect(mock).not.toHaveBeenCalled();
  await expect(makeDraft(input, true, mock)).rejects.toThrow("offline");
  expect(await makeDraft(input, true)).toContain(input.experience);
});
it("matches multilingual remote jobs and detects provider overlaps without merging distinct links", () => {
  const row = {
    title: "Développeur",
    company_name: "École",
    id: 12,
    url: "https://remotive.com/remote-jobs/test",
    candidate_required_location: "Worldwide",
  };
  const result = parseRemote(
    { jobs: [row, {}, { ...row, url: "https://other.example/" }] },
    at.toISOString(),
  );
  expect(result.rejected).toEqual([2, 3]);
  const v = result.vacancies[0]!;
  const p = {
    id: "p",
    roles: ["développeur"],
    modes: [],
    region: "Paris",
    required: [],
    preferred: [],
  };
  expect(matchVacancy(p, v).result).toBe("Match");
  expect(matchVacancy(p, { ...v, region: "EU" }).result).toBe("Review");
  expect(previewBatch([{ ...v, source: "manual" }], [v])[0]?.kind).toBe(
    "duplicate",
  );
  expect(
    previewBatch(
      [{ ...v, source: "arbeitnow", url: "https://www.arbeitnow.com/jobs/12" }],
      [v],
    )[0]?.kind,
  ).toBe("possible");
  expect(previewBatch([v], [v])[0]?.kind).toBe("duplicate");
});
it("asks for review when a European feed gives a city instead of a country", () => {
  const profile = {
    id: "p",
    roles: ["Engineer"],
    region: "Germany",
    required: [],
    preferred: [],
    modes: [],
  };
  const v = {
    id: "v",
    source: "arbeitnow",
    title: "Engineer",
    region: "Berlin",
    discoveredAt: at.toISOString(),
    updatedAt: at.toISOString(),
  };
  expect(matchVacancy(profile, v).result).toBe("Review");
  expect(matchVacancy({ ...profile, region: "Berlin" }, v).result).toBe(
    "Match",
  );
  expect(matchVacancy({ ...profile, roles: ["Accountant"] }, v).result).toBe(
    "Exclude",
  );
});
