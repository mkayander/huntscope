import { previewBatch } from "../ingest";
import { matchVacancy } from "../matching";
import type { Vacancy, Workspace } from "../workspace";
import { FeedError } from "./arbeitnow";

export function retryAt(error: unknown, now: number) {
  const rate = error instanceof FeedError && error.kind === "rate-limit";
  const value = error instanceof FeedError ? error.retryAfter : null;
  const deadline =
    value && /^\d+$/.test(value)
      ? now + Number(value) * 1000
      : Date.parse(value ?? "");
  return Math.max(
    now + (rate ? 3600000 : 60000),
    Number.isFinite(deadline) ? deadline : 0,
  );
}
export function batch(w: Workspace, posts: Vacancy[], seen: string[]) {
  const prior = new Set(seen);
  const available = previewBatch(w.vacancies, posts).filter(
    (r) => r.kind !== "duplicate",
  );
  const fresh = available.filter((r) => !prior.has(r.vacancy.id)).length;
  return {
    fresh,
    repeats: posts.length - fresh,
    ids: [...new Set([...posts.map((p) => p.id), ...seen])].slice(0, 3000),
    available,
  };
}
export function ranked(w: Workspace, posts: Vacancy[]) {
  const profile = w.profiles[0];
  if (!profile) return [];
  const order = { Match: 0, Review: 1, Exclude: 2 };
  return batch(w, posts, [])
    .available.map((row) => ({
      ...row,
      match: matchVacancy(profile, row.vacancy),
    }))
    .sort(
      (a, b) =>
        order[a.match.result] - order[b.match.result] ||
        b.match.score - a.match.score ||
        (b.vacancy.publishedAt ?? "").localeCompare(
          a.vacancy.publishedAt ?? "",
        ),
    );
}
export function bookmark(w: Workspace, v: Vacancy): Workspace {
  if (
    !v.url ||
    w.vacancies.some((item) => item.id === v.id) ||
    !batch(w, [v], []).available.length
  )
    return w;
  const { id, url, source, externalId, discoveredAt, updatedAt } = v;
  return {
    ...w,
    vacancies: [
      { id, url, source, externalId, discoveredAt, updatedAt },
      ...w.vacancies,
    ],
  };
}
