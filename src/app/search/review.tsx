import { useDiscovery } from "./discover";
import { ranked } from "~/lib/job-search/sources/discovery";
import { Notes, Progress } from "./board";
import { currentStage, jobName } from "~/lib/job-search/workflow";
import { Calendar, Draft } from "./application-tools";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useWorkspace } from "./shell";
import { matchVacancy } from "~/lib/job-search/matching";
import {
  applied,
  decide,
  localDay,
  todayItems,
  suggestedDate,
} from "~/lib/job-search/actions";
import type { FollowUp, Vacancy } from "~/lib/job-search/workspace";

function PersonalLabel({ v }: { v: Vacancy }) {
  const { w, save } = useWorkspace();
  return (
    <details>
      <summary>{v.label ? "Edit" : "Add"} personal label</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const label =
            (
              e.currentTarget.elements.namedItem("label") as HTMLInputElement
            ).value.trim() || undefined;
          if (label !== v.label)
            void save({
              ...w,
              vacancies: w.vacancies.map((item) =>
                item.id === v.id ? { ...item, label } : item,
              ),
            });
        }}
      >
        <label>
          Personal label
          <input
            key={v.label ?? ""}
            name="label"
            maxLength={100}
            defaultValue={v.label}
            placeholder="e.g. Studio designer"
          />
        </label>
        <small>
          Leave blank to remove. Labels are included in backups and do not
          affect matching.
        </small>
        <button type="submit">Save label</button>
      </form>
    </details>
  );
}
function Reminder({ vacancyId, item }: { vacancyId: string; item?: FollowUp }) {
  const { w, save } = useWorkspace();
  const suggested = suggestedDate(w, vacancyId, localDay(new Date()));
  function change(next: FollowUp) {
    void save({
      ...w,
      followUps: item
        ? w.followUps.map((f) => (f.id === item.id ? next : f))
        : [...w.followUps, next],
    });
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const due = (
          e.currentTarget.elements.namedItem("due") as HTMLInputElement
        ).value;
        change({ vacancyId, id: item?.id ?? crypto.randomUUID(), due });
      }}
    >
      <label>
        Follow up
        <input type="date" name="due" required defaultValue={item?.due} />
      </label>
      <div className="flex flex-wrap gap-2">
        {suggested && (
          <button
            type="button"
            onClick={(e) => {
              const input = e.currentTarget.form!.elements.namedItem(
                "due",
              ) as HTMLInputElement;
              input.value = suggested;
              input.focus();
            }}
          >
            Use suggested date · {suggested}
          </button>
        )}
        <button type="submit">{item ? "Reschedule" : "Schedule"}</button>
        {item && <Calendar item={item} />}
        {item && (
          <button
            type="button"
            onClick={() =>
              change({ ...item, completedAt: new Date().toISOString() })
            }
          >
            Complete
          </button>
        )}
      </div>
    </form>
  );
}
export function Review() {
  const { w, base, save } = useWorkspace();
  const p = w.profiles[0];
  const rows = w.vacancies.map((v, index) => ({
    v,
    index,
    match: p && matchVacancy(p, v),
  }));
  return (
    <>
      {!p && (
        <Link className="action" href={base + "/profile"}>
          Create a profile
        </Link>
      )}
      {!rows.length && (
        <Link className="action" href={base + "/import"}>
          Add a vacancy
        </Link>
      )}
      {["Match", "Review", "Exclude", "Unrated"].map((group) => {
        const items = rows.filter(
          (r) => (r.match?.result ?? "Unrated") === group,
        );
        if (!items.length) return null;
        return (
          <section key={group}>
            <h2 className="my-4 text-xl text-teal-200">
              {group} · {items.length}
            </h2>
            {items.map(({ v, index, match }) => {
              const d = w.decisions.find(
                (x) => x.profileId === p?.id && x.vacancyId === v.id,
              );
              const sent = w.applications.find((a) => a.vacancyId === v.id);
              const reminder = w.followUps.find(
                (f) => f.vacancyId === v.id && !f.completedAt,
              );
              return (
                <article id={"job-" + v.id} key={v.id}>
                  <h3 className="text-xl font-semibold">{jobName(v)}</h3>
                  {v.url && !v.title && <PersonalLabel v={v} />}
                  {v.url && (
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {v.source === "remotive" ? "Remotive · " : ""}Open
                      original ↗
                    </a>
                  )}
                  {match && (
                    <strong className="text-teal-200">
                      {match.score}% fit ·{" "}
                      {match.result === "Exclude"
                        ? "Excluded by a rule"
                        : match.matched +
                          " of " +
                          match.reasons.length +
                          " criteria met"}
                    </strong>
                  )}
                  {match?.reasons.map((r, i) => (
                    <p key={i}>
                      {r.rule} · {r.evidence} ({r.result})
                    </p>
                  ))}
                  <Link
                    href={base + "/import?edit=" + w.revision + "-" + index}
                  >
                    Edit details →
                  </Link>
                  <Notes v={v} />
                  <Draft title={v.title} />
                  {d && (
                    <p role="status">
                      {d.action === "save"
                        ? "Saved"
                        : "Dismissed · " + (d.reason ?? "")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {p && (
                      <>
                        <button
                          disabled={d?.action === "save"}
                          onClick={() =>
                            void save(
                              decide(w, {
                                action: "save",
                                profileId: p.id,
                                vacancyId: v.id,
                                decidedAt: new Date().toISOString(),
                              }),
                            )
                          }
                        >
                          Save
                        </button>
                        <button
                          onClick={() => {
                            const reason = prompt(
                              "Why is this vacancy unsuitable?",
                            )?.trim();
                            if (reason)
                              void save(
                                decide(w, {
                                  action: "dismiss",
                                  reason,
                                  profileId: p.id,
                                  vacancyId: v.id,
                                  decidedAt: new Date().toISOString(),
                                }),
                              );
                          }}
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                    <button
                      disabled={!!sent}
                      onClick={() =>
                        void save(applied(w, v.id, new Date().toISOString()))
                      }
                    >
                      {sent ? currentStage(sent) : "Mark applied"}
                    </button>
                  </div>
                  <details open={!!reminder}>
                    <summary className="cursor-pointer">
                      {reminder
                        ? "Next contact · " + reminder.due
                        : "Add follow-up"}
                    </summary>
                    <Reminder
                      key={reminder?.id}
                      vacancyId={v.id}
                      item={reminder}
                    />
                  </details>
                </article>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
export function Today() {
  const { w, base } = useWorkspace();
  const { local, remote } = useDiscovery();
  const [day, set] = useState("");
  useEffect(() => {
    const tick = () => set(localDay(new Date()));
    tick();
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  if (!day) return null;
  const { due, saved, newMatches } = todayItems(w, day);
  const feeds = [local, remote].filter((f) => f.state.enabled);
  const known = new Set([
    ...due.map((f) => f.vacancyId),
    ...newMatches.map((v) => v.id),
  ]);
  const matches = ranked(
    w,
    feeds.flatMap((f) => f.posts),
  ).filter((r) => r.match.result === "Match" && !known.has(r.vacancy.id));
  const unavailable = feeds.some((f) => !f.loaded || f.state.error);

  function link(v: Vacancy) {
    return (
      <Link
        className="underline"
        href={base + "/review#job-" + encodeURIComponent(v.id)}
      >
        {jobName(v)} →
      </Link>
    );
  }
  return (
    <>
      <h2 className="my-4 text-xl">
        Contacts due · {new Set(due.map((f) => f.vacancyId)).size}
      </h2>
      {!due.length && <p>No follow-ups due.</p>}
      {due
        .filter(
          (f, i) => due.findIndex((x) => x.vacancyId === f.vacancyId) === i,
        )
        .map((f) => {
          const v = w.vacancies.find((v) => v.id === f.vacancyId);
          return (
            v && (
              <article key={f.id}>
                {link(v)}
                <strong>
                  {f.due < day ? "Overdue" : "Due today"} · {f.due}
                </strong>
                <Reminder vacancyId={v.id} item={f} />
              </article>
            )
          );
        })}
      <h2 className="my-4 text-xl">Saved to pursue · {saved.length}</h2>
      {saved.map((v) => (
        <article key={v.id}>{link(v)}</article>
      ))}
      {!saved.length && <p>No saved jobs waiting for an application.</p>}
      <h2 className="my-4 text-xl">New matches · {newMatches.length}</h2>
      {!newMatches.length && (
        <Link href={base + "/review"}>
          No new matches. Review all vacancies →
        </Link>
      )}
      {newMatches.map((v) => (
        <article key={v.id}>{link(v)}</article>
      ))}
      {base === "/search/local" && (
        <article className="mt-4">
          <h2 className="text-xl">Discovery</h2>
          {!feeds.length ? (
            <p>Enable a source to find more jobs.</p>
          ) : (
            <>
              {feeds.some((f) => f.loaded) && (
                <p>Matches in loaded feeds · {matches.length}</p>
              )}
              {unavailable && (
                <p>
                  {feeds.some((f) => f.busy)
                    ? "Checking sources…"
                    : "Some feeds are unavailable. Check refresh times in Discover."}
                </p>
              )}
            </>
          )}
          <Link className="underline" href={base + "/discover"}>
            Open Discover →
          </Link>
        </article>
      )}
      <div className="mt-6">
        <Progress />
      </div>
    </>
  );
}
