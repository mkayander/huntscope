import { vacancySchema, type Vacancy } from "./workspace";

export function normalizeVacancy(input: Vacancy) {
  const v = vacancySchema.parse(input);
  v.source = v.source.toLowerCase();
  if (v.url) {
    const url = new URL(v.url);
    if (url.username || url.password)
      throw new Error("Remove credentials from vacancy link");
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    v.url = url.href;
  }
  return v;
}
const fold = (s?: string) => s?.toLowerCase().replace(/\s+/gu, " ");
function keys(v: Vacancy) {
  const ids: string[] = [];
  if (v.externalId) ids.push(JSON.stringify([v.source, v.externalId]));
  if (v.url) ids.push(v.url);
  if (!ids.length)
    ids.push(
      JSON.stringify([
        fold(v.title),
        fold(v.company),
        fold(v.description),
        fold(v.region),
        v.mode,
        v.pay,
      ]),
    );
  return ids;
}
function pair(v: Vacancy) {
  return v.company && v.title
    ? JSON.stringify([fold(v.company), fold(v.title)])
    : undefined;
}
export function previewBatch(
  existing: readonly Vacancy[],
  incoming: readonly Vacancy[],
) {
  const exact = new Map<string, string>();
  const similar = new Map<string, string>();
  function index(v: Vacancy) {
    for (const key of keys(v)) exact.set(key, v.id);
    const key = pair(v);
    if (key) similar.set(key, v.id);
  }
  existing.forEach((v) => index(normalizeVacancy(v)));
  return incoming.map((input) => {
    const vacancy = normalizeVacancy(input);
    const duplicate = keys(vacancy)
      .map((key) => exact.get(key))
      .find(Boolean);
    if (duplicate)
      return { kind: "duplicate" as const, vacancy, relatedId: duplicate };
    const key = pair(vacancy);
    const relatedId = key ? similar.get(key) : undefined;
    index(vacancy);
    return relatedId
      ? { kind: "possible" as const, vacancy, relatedId }
      : { kind: "new" as const, vacancy };
  });
}
