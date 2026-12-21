import { z } from "zod";
import { normalizeVacancy } from "../ingest";
import type { Vacancy } from "../workspace";
import { FeedError, plain } from "./arbeitnow";

const text = z.string().trim().min(1);
const job = z.object({
  publication_date: z.string().optional(),
  id: z.int().positive(),
  title: text,
  company_name: text,
  url: z.url(),
  candidate_required_location: z.string().nullish(),
  description: z.string().nullish(),
});
export function parseRemote(raw: unknown, at: string) {
  const parsed = z.object({ jobs: z.array(z.unknown()) }).safeParse(raw);
  if (!parsed.success) throw new FeedError("invalid");
  const vacancies: Vacancy[] = [],
    rejected: number[] = [];
  parsed.data.jobs.forEach((value, i) => {
    const result = job.safeParse(value);
    if (!result.success) {
      rejected.push(i + 1);
      return;
    }
    const j = result.data;
    const url = new URL(j.url);
    if (
      url.origin !== "https://remotive.com" ||
      !url.pathname.startsWith("/remote-jobs/") ||
      url.username ||
      url.password
    ) {
      rejected.push(i + 1);
      return;
    }
    const date = j.publication_date;
    const timestamp = date
      ? Date.parse(/(Z|[+-]\d\d:\d\d)$/i.test(date) ? date : date + "Z")
      : NaN;
    vacancies.push(
      normalizeVacancy({
        id: "remotive:" + j.id,
        source: "remotive",
        externalId: String(j.id),
        title: j.title,
        url: j.url,
        company: j.company_name,
        mode: "remote",
        region: (j.candidate_required_location ?? "").trim() || undefined,
        description: plain(j.description ?? "") || undefined,
        publishedAt: Number.isFinite(timestamp)
          ? new Date(timestamp).toISOString()
          : undefined,
        discoveredAt: at,
        updatedAt: at,
      }),
    );
  });
  if (!vacancies.length && rejected.length) throw new FeedError("invalid");
  return { vacancies, rejected };
}
export async function fetchRemote() {
  const response = await fetch(
    "https://remotive.com/api/remote-jobs?limit=100",
    {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    },
  ).catch(() => {
    throw new FeedError("network");
  });
  if (!response.ok)
    throw new FeedError(
      response.status === 429 ? "rate-limit" : "http",
      response.status,
      response.headers.get("retry-after"),
    );
  const raw: unknown = await response.json().catch(() => {
    throw new FeedError("invalid");
  });
  return parseRemote(raw, new Date().toISOString());
}
