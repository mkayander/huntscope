import { afterEach, expect, it, vi } from "vitest";
import { fetchArbeitnow, parsePage } from "./arbeitnow";
import { previewBatch } from "../ingest";
const at = "2026-01-01T00:00:00Z";
const job = {
  slug: "translator-12",
  title: "Translator",
  company_name: "Example",
  url: "https://www.arbeitnow.fr/jobs/translator-12",
  description: "&lt;p&gt;French &amp; Spanish&lt;/p&gt;",
  remote: false,
};
const raw = { data: [job], links: { next: null } };
afterEach(() => {
  vi.unstubAllGlobals();
});
it("preserves source identity and keeps unknown conditions explicit", () => {
  const a = parsePage(
    { ...raw, data: [job, {}, { ...job, url: "https://example.org/jobs/1" }] },
    1,
    at,
  );
  expect(a.rejected).toEqual([2, 3]);
  expect(a.vacancies[0]).toMatchObject({
    description: "French & Spanish",
    mode: undefined,
    region: undefined,
  });
  expect(
    previewBatch(a.vacancies, parsePage(raw, 1, at).vacancies)[0]?.kind,
  ).toBe("duplicate");
});
it("validates next page and never follows arbitrary links", async () => {
  const next = "https://www.arbeitnow.com/api/job-board-api?page=2";
  expect(parsePage({ ...raw, links: { next } }, 1, at).next).toBe(2);
  expect(() => parsePage({ ...raw, links: { next } }, 2, at)).toThrow();
  expect(() =>
    parsePage({ ...raw, links: { next: "https://example.org" } }, 1, at),
  ).toThrow();
  const request = vi.fn().mockResolvedValue(Response.json(raw));
  vi.stubGlobal("fetch", request);
  expect((await fetchArbeitnow(2)).next).toBeNull();
  expect(request).toHaveBeenCalledWith(
    next,
    expect.objectContaining({ credentials: "omit", redirect: "error" }),
  );
});
it("distinguishes empty results from schema and transport failures", async () => {
  expect(parsePage({ ...raw, data: [] }, 1, at).vacancies).toEqual([]);
  expect(() => parsePage({ ...raw, data: [{}] }, 1, at)).toThrow();
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "retry-after": "60" } }),
    )
    .mockResolvedValueOnce(new Response("bad json"))
    .mockRejectedValueOnce(new Error());
  vi.stubGlobal("fetch", request);
  for (const kind of ["rate-limit", "invalid", "network"])
    await expect(fetchArbeitnow()).rejects.toMatchObject({ kind });
});
