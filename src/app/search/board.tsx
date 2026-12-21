import Link from "next/link";
import { useState, useEffect } from "react";
import {
  activity,
  boardRows,
  jobName,
  move,
  stages,
  type Stage,
} from "~/lib/job-search/workflow";
import { localDay } from "~/lib/job-search/actions";
import type { Vacancy } from "~/lib/job-search/workspace";
import { useWorkspace } from "./shell";

export function Notes({ v }: { v: Vacancy }) {
  const { w, save } = useWorkspace();
  return (
    <details>
      <summary>Personal notes{v.notes ? " · added" : ""}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const notes = (
            e.currentTarget.elements.namedItem("notes") as HTMLTextAreaElement
          ).value.trim();
          void save({
            ...w,
            vacancies: w.vacancies.map((x) =>
              x.id === v.id ? { ...x, notes } : x,
            ),
          });
        }}
      >
        <label>
          Notes for this vacancy
          <textarea
            key={v.notes}
            name="notes"
            rows={3}
            defaultValue={v.notes}
          />
        </label>
        <button type="submit">Save notes</button>
      </form>
    </details>
  );
}

export function Progress() {
  const { w } = useWorkspace();
  const [day, set] = useState("");
  useEffect(() => {
    const tick = () => set(localDay(new Date()));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  if (!day) return null;
  return (
    <section className="mb-6 rounded-xl border border-slate-700 p-4">
      <h2 className="font-semibold text-teal-200">
        Activity across all profiles
      </h2>
      <table className="mt-2 w-full text-sm tabular-nums">
        <thead>
          <tr>
            <th className="text-left">Milestone</th>
            <th>Today</th>
            <th>Last 7 days</th>
          </tr>
        </thead>
        <tbody>
          {activity(w, day).map((a) => (
            <tr key={a.label}>
              <td className="py-1">{a.label}</td>
              <td className="text-center">{a.today}</td>
              <td className="text-center">{a.week}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Board() {
  const { w, save, base } = useWorkspace();
  const rows = boardRows(w);
  const [selected, select] = useState<string[]>([]);
  const [target, pick] = useState<Stage>("Applied");
  const checked = rows
    .filter((r) => selected.includes(r.v.id))
    .map((r) => r.v.id);
  const columns = [
    ...new Set(["Saved", ...stages, ...rows.map((r) => r.stage)]),
  ];
  function change(ids: string[], stage: Stage) {
    void save(move(w, ids, stage, new Date().toISOString())).then((ok) => {
      if (ok) select([]);
    });
  }
  return (
    <>
      <Progress />
      <p className="mb-4 text-sm text-slate-300">
        Saved jobs belong to your current profile. Applications appear across
        all profiles. Stage changes only update your tracker.
      </p>
      {!rows.length ? (
        <Link className="action" href={base + "/review"}>
          Save a vacancy in Review →
        </Link>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label>
              Jump to column
              <select
                value=""
                onChange={(e) => {
                  const lane = document.getElementById(e.target.value);
                  lane?.focus({ preventScroll: true });
                  lane?.scrollIntoView({ block: "nearest", inline: "start" });
                }}
              >
                <option value="" disabled>
                  Choose column
                </option>
                {columns.map((column, i) => (
                  <option key={column} value={"lane-" + i}>
                    {column} ({rows.filter((r) => r.stage === column).length})
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() =>
                select(
                  checked.length === rows.length ? [] : rows.map((r) => r.v.id),
                )
              }
            >
              {checked.length === rows.length
                ? "Clear selection"
                : "Select all"}
            </button>
            <label>
              Move selected to
              <select
                value={target}
                onChange={(e) => pick(e.target.value as Stage)}
              >
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              disabled={!checked.length}
              onClick={() => change(checked, target)}
            >
              Move {checked.length} jobs
            </button>
          </div>
          <div
            className="board"
            tabIndex={0}
            role="region"
            aria-label="Application stages"
          >
            {columns.map((column, i) => {
              const items = rows.filter((r) => r.stage === column);
              return (
                <section
                  key={column}
                  id={"lane-" + i}
                  tabIndex={-1}
                  aria-label={column}
                  className="lane"
                >
                  <h2 className="mb-3 flex justify-between font-semibold">
                    {column}
                    <span className="text-teal-200">{items.length}</span>
                  </h2>
                  {items.map(({ v, app }) => (
                    <article key={v.id}>
                      <label>
                        <input
                          type="checkbox"
                          checked={checked.includes(v.id)}
                          onChange={(e) =>
                            select(
                              e.target.checked
                                ? [...checked, v.id]
                                : checked.filter((id) => id !== v.id),
                            )
                          }
                        />{" "}
                        Select job
                      </label>
                      <Link
                        className="font-medium underline"
                        href={base + "/review#job-" + encodeURIComponent(v.id)}
                      >
                        {jobName(v)}
                      </Link>
                      <label>
                        Stage
                        <select
                          value={column}
                          onChange={(e) =>
                            change([v.id], e.target.value as Stage)
                          }
                        >
                          {!stages.some((s) => s === column) && (
                            <option disabled>{column}</option>
                          )}
                          {stages.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <Notes v={v} />
                      {app && (
                        <details>
                          <summary>Timeline · {app.history.length}</summary>
                          <ol>
                            {app.history.map((h, i) => (
                              <li className="mt-2 text-sm" key={i}>
                                {h.status} · {new Date(h.at).toLocaleString()}
                              </li>
                            ))}
                          </ol>
                        </details>
                      )}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
