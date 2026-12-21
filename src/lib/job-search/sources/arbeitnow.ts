import { z } from "zod";
import { normalizeVacancy } from "../ingest";
import type { Vacancy } from "../workspace";

const endpoint = "https://www.arbeitnow.com/api/job-board-api";
const pageSchema = z.object({
  data: z.array(z.unknown()),
  links: z.object({ next: z.string().nullable() }),
});
const text = z.string().trim().min(1);
const posting = z.object({
  created_at: z
    .number()
    .int()
    .positive()
    .max(253402300799)
    .nullish()
    .catch(undefined),
  slug: text,
  title: text,
  company_name: text,
  url: z.url(),
  remote: z.boolean().nullish(),
  location: z.string().nullish(),
  description: z.string().nullish(),
});
export class FeedError extends Error {
  constructor(
    readonly kind: "network" | "rate-limit" | "http" | "invalid",
    readonly status?: number,
    readonly retryAfter?: string | null,
  ) {
    super("Job feed: " + kind);
  }
}
// Plain text for matching only. Never mount provider HTML in the document.
export function plain(html: string) {
  return html
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<[^<>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/gu, " ")
    .trim();
}
export function parsePage(raw: unknown, page: number, at: string) {
  const parsed = pageSchema.safeParse(raw);
  if (!parsed.success) throw new FeedError("invalid");
  const { links, data } = parsed.data;
  const next = links.next === null ? null : page + 1;
  if (next !== null && links.next !== endpoint + "?page=" + next)
    throw new FeedError("invalid");
  const vacancies: Vacancy[] = [];
  const rejected: number[] = [];
  data.forEach((value, i) => {
    const job = posting.safeParse(value);
    if (!job.success) {
      rejected.push(i + 1);
      return;
    }
    const j = job.data;
    const url = new URL(j.url);
    if (
      !/^https:\/\/www\.arbeitnow\.(com|co\.uk|fr|ch|nl)$/.test(url.origin) ||
      !url.pathname.startsWith("/jobs/") ||
      url.username ||
      url.password
    ) {
      rejected.push(i + 1);
      return;
    }
    const id = url.hostname + ":" + j.slug;
    vacancies.push(
      normalizeVacancy({
        id: "arbeitnow:" + id,
        source: "arbeitnow",
        externalId: id,
        url: j.url,
        title: j.title,
        company: j.company_name,
        description: plain(j.description ?? "") || undefined,
        mode: j.remote ? "remote" : undefined,
        region: (j.location ?? "").trim() || undefined,
        publishedAt: j.created_at
          ? new Date(j.created_at * 1000).toISOString()
          : undefined,
        discoveredAt: at,
        updatedAt: at,
      }),
    );
  });
  if (data.length && !vacancies.length) throw new FeedError("invalid");
  return { vacancies, rejected, next };
}
export async function fetchArbeitnow(page = 1, signal?: AbortSignal) {
  if (!Number.isSafeInteger(page) || page < 1) throw new FeedError("invalid");
  let response: Response;
  try {
    response = await fetch(page === 1 ? endpoint : endpoint + "?page=" + page, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: signal ?? AbortSignal.timeout(20000),
    });
  } catch {
    throw new FeedError("network");
  }
  if (!response.ok)
    throw new FeedError(
      response.status === 429 ? "rate-limit" : "http",
      response.status,
      response.headers.get("retry-after"),
    );
  const raw: unknown = await response.json().catch(() => {
    throw new FeedError("invalid");
  });
  return parsePage(raw, page, new Date().toISOString());
}
