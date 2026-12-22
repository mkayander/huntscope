export function localDay(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

import type { Workspace, Vacancy, Application } from "./workspace";

export const stages = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Accepted",
  "Rejected",
  "Declined",
] as const;
export type Stage = (typeof stages)[number];
export function currentStage(a: Application) {
  const latest = a.history.at(-1)!.status;
  return stages.find((s) => s.toLowerCase() === latest.toLowerCase()) ?? latest;
}
export function move(
  w: Workspace,
  ids: string[],
  stage: Stage,
  at: string,
): Workspace {
  const selected = new Set(ids);
  const applications = w.applications.map((a) => {
    if (!selected.delete(a.vacancyId) || currentStage(a) === stage) return a;
    return { ...a, history: [...a.history, { status: stage, at }] };
  });
  for (const v of w.vacancies) {
    if (selected.has(v.id))
      applications.push({ vacancyId: v.id, history: [{ status: stage, at }] });
  }
  return { ...w, applications };
}
export function boardRows(w: Workspace) {
  const apps = new Map(w.applications.map((a) => [a.vacancyId, a]));
  const saved = new Set(
    w.decisions
      .filter((d) => d.profileId === w.profiles[0]?.id && d.action === "save")
      .map((d) => d.vacancyId),
  );
  return w.vacancies.flatMap((v) => {
    const app = apps.get(v.id);
    if (!app && !saved.has(v.id)) return [];
    return [{ v, app, stage: app ? currentStage(app) : "Saved" }];
  });
}
export function activity(w: Workspace, day: string) {
  const start = new Date(day + "T12:00:00");
  start.setDate(start.getDate() - 6);
  const first = localDay(start);
  const dates = (values: string[]) => {
    const days = values.map((value) => localDay(new Date(value)));
    return {
      today: days.filter((d) => d === day).length,
      week: days.filter((d) => d >= first && d <= day).length,
    };
  };
  return [
    {
      label: "Applications",
      ...dates(w.applications.map((a) => a.history[0]!.at)),
    },
    {
      label: "Interviews",
      ...dates(
        w.applications.flatMap(
          (a) =>
            a.history.find((h) => h.status.toLowerCase() === "interview")?.at ??
            [],
        ),
      ),
    },
    {
      label: "Offers",
      ...dates(
        w.applications.flatMap(
          (a) =>
            a.history.find((h) => h.status.toLowerCase() === "offer")?.at ?? [],
        ),
      ),
    },
    {
      label: "Follow-ups completed",
      ...dates(w.followUps.flatMap((f) => f.completedAt ?? [])),
    },
  ];
}
export const jobName = (v: Vacancy) =>
  [
    v.label ?? v.title ?? (v.url ? v.source + " · " + v.url : v.description),
    v.company,
  ]
    .filter(Boolean)
    .join(" · ");
