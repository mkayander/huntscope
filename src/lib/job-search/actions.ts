import type { Workspace, Decision } from "./workspace";
import { boardRows, currentStage, localDay } from "./workflow";
import { matchVacancy } from "./matching";
export function decide(w: Workspace, d: Decision): Workspace {
  return {
    ...w,
    decisions: [
      ...w.decisions.filter(
        (x) => x.profileId !== d.profileId || x.vacancyId !== d.vacancyId,
      ),
      d,
    ],
  };
}
export function applied(
  w: Workspace,
  vacancyId: string,
  at: string,
): Workspace {
  if (w.applications.some((a) => a.vacancyId === vacancyId)) return w;
  return {
    ...w,
    applications: [
      ...w.applications,
      { vacancyId, history: [{ status: "applied", at }] },
    ],
  };
}
export { localDay };
export function suggestedDate(w: Workspace, id: string, today: string) {
  const app = w.applications.find((a) => a.vacancyId === id);
  if (
    !app ||
    ["Accepted", "Rejected", "Declined"].includes(currentStage(app)) ||
    w.followUps.some((f) => f.vacancyId === id)
  )
    return;
  const date = new Date(app.history[0]!.at);
  date.setDate(date.getDate() + 7);
  const day = localDay(date);
  return day >= today ? day : undefined;
}
export function todayItems(w: Workspace, day: string) {
  const p = w.profiles[0];
  const seen = new Set([
    ...w.decisions.filter((d) => d.profileId === p?.id).map((d) => d.vacancyId),
    ...w.applications.map((a) => a.vacancyId),
  ]);
  const due = w.followUps
    .filter((f) => !f.completedAt && f.due <= day)
    .sort((a, b) => a.due.localeCompare(b.due));
  const scheduled = new Set(due.map((f) => f.vacancyId));
  return {
    due,
    saved: boardRows(w)
      .filter((r) => !r.app && !scheduled.has(r.v.id))
      .map((r) => r.v),
    newMatches: w.vacancies.filter(
      (v) =>
        p &&
        !scheduled.has(v.id) &&
        !seen.has(v.id) &&
        matchVacancy(p, v).result === "Match",
    ),
  };
}
