import { reviewShortcut } from "~/lib/job-search/shortcuts";
import { useRef, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { bookmark, ranked } from "~/lib/job-search/sources/discovery";
import { decide } from "~/lib/job-search/actions";
import type { Vacancy } from "~/lib/job-search/workspace";
import { useWorkspace } from "./shell";

export const filterKey = "huntscope.discovery.filters.v1";
const schema = z.object({
  query: z.string(),
  location: z.string(),
  source: z.enum(["All", "Arbeitnow", "Remotive"]),
  remote: z.boolean(),
  result: z.enum(["All", "Match", "Review", "Exclude"]),
});
type Filters = z.infer<typeof schema>;
const defaults: Filters = {
  query: "",
  location: "",
  source: "All",
  remote: false,
  result: "All",
};
function profileFilterKey(workspace: string, profile?: string) {
  return filterKey + "." + JSON.stringify([workspace, profile]);
}
export function migrateFilters(workspace: string, profile: string) {
  try {
    const key = profileFilterKey(workspace, profile);
    const legacy = localStorage.getItem(filterKey);
    if (legacy !== null) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, legacy);
      localStorage.removeItem(filterKey);
    }
  } catch {
    /* Storage may be disabled. Keep in-memory filters available. */
  }
}
function readFilters(key: string) {
  try {
    return schema.parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return defaults;
  }
}

export function Countdown({ until }: { until: number }) {
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.ceil((until - now) / 1000);
  if (left <= 0) return <p>Ready to refresh</p>;
  return (
    <p>
      Refresh in {Math.floor(left / 3600)}h {Math.floor((left % 3600) / 60)}m{" "}
      {left % 60}s
    </p>
  );
}

export function Results({
  local,
  remote,
}: {
  local: Vacancy[];
  remote: Vacancy[];
}) {
  const { w, save, undo } = useWorkspace();
  const key = profileFilterKey(w.id, w.profiles[0]?.id);
  const [filters, set] = useState(() => readFilters(key));
  const [limit, more] = useState(15);
  const [feedback, tell] = useState("");
  const [focused, mode] = useState(false);
  const [position, go] = useState(0);
  const [last, record] = useState<string>();
  const panel = useRef<HTMLDivElement>(null);
  const writing = useRef(false);
  const profile = w.profiles[0];
  const rows = useMemo(
    () => ranked(w, [...local, ...remote]),
    [w, local, remote],
  );
  const terms = filters.query.trim().toLowerCase().split(/\s+/);
  const visible = rows.filter(({ vacancy: v, match }) => {
    const searchable = [v.title, v.company, v.description]
      .join(" ")
      .toLowerCase();
    return (
      (filters.source === "All" || v.source === filters.source.toLowerCase()) &&
      (filters.result === "All" || match.result === filters.result) &&
      (!filters.remote || v.mode === "remote") &&
      (v.region ?? "")
        .toLowerCase()
        .includes(filters.location.trim().toLowerCase()) &&
      terms.every((t) => searchable.includes(t))
    );
  });
  function update(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    set(next);
    more(15);
    go(0);
    record(undefined);
    tell("");
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      tell("Filters are temporary because site storage is unavailable.");
    }
  }
  const index = Math.max(0, Math.min(position, visible.length - 1));
  const current = visible[index]?.vacancy;
  const restored =
    last !== undefined && rows.some((r) => r.vacancy.id === last);
  function focusPanel() {
    panel.current?.focus();
  }
  useEffect(() => {
    if (focused && restored) focusPanel();
  }, [focused, restored]);
  function navigate(delta: number) {
    go(Math.max(0, Math.min(visible.length - 1, index + delta)));
    focusPanel();
  }
  async function act(v: Vacancy, action: "save" | "dismiss", reason?: string) {
    if (!profile || writing.current) return;
    const next = bookmark(w, v);
    if (!next.vacancies.some((item) => item.id === v.id)) return;
    writing.current = true;
    const ok = await save(
      decide(next, {
        profileId: profile.id,
        vacancyId: v.id,
        action,
        reason,
        decidedAt: new Date().toISOString(),
      }),
    );
    writing.current = false;
    if (focused) focusPanel();
    if (ok) {
      record(v.id);
      if (focused) go(index);
      tell(
        action === "save"
          ? "Link saved to Board and Review."
          : "Dismissed. You can restore the link from Review.",
      );
    }
  }
  return (
    <section aria-label="Combined vacancies">
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <label>
          Search jobs
          <input
            type="search"
            value={filters.query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder="Title, company or keywords"
          />
        </label>
        <label>
          Location
          <input
            type="search"
            value={filters.location}
            onChange={(e) => update({ location: e.target.value })}
          />
        </label>
        <label>
          Filter by source
          <select
            value={filters.source}
            onChange={(e) =>
              update({ source: e.target.value as Filters["source"] })
            }
          >
            {schema.shape.source.options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Fit group
          <select
            value={filters.result}
            onChange={(e) =>
              update({ result: e.target.value as Filters["result"] })
            }
          >
            {schema.shape.result.options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.remote}
            onChange={(e) => update({ remote: e.target.checked })}
          />{" "}
          Remote only
        </label>
        <button onClick={() => update(defaults)}>Clear filters</button>
      </div>
      <p className="mb-2" role="status">
        {visible.length} of {rows.length} available jobs ·{" "}
        {profile?.name ?? profile?.roles.join(", ")}
      </p>
      <p className="mb-4 text-teal-200" role="status">
        {restored ? "Decision undone." : feedback}
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <button
          aria-pressed={focused}
          onClick={() => {
            mode(!focused);
            go(0);
            if (!focused) focusPanel();
          }}
        >
          {focused ? "Exit focused review" : "Start focused review"}
        </button>
        {focused && (
          <>
            <button disabled={index === 0} onClick={() => navigate(-1)}>
              Previous
            </button>
            <button
              disabled={index + 1 >= visible.length}
              onClick={() => navigate(1)}
            >
              Next
            </button>
            {last && !restored && undo && (
              <button onClick={() => void undo()}>Undo decision</button>
            )}
          </>
        )}
      </div>
      <div
        ref={panel}
        tabIndex={focused ? 0 : -1}
        role="region"
        aria-label="Review queue"
        className="scroll-mt-4 rounded-xl"
        onKeyDown={(e) => {
          if (
            !focused ||
            !current ||
            e.target !== e.currentTarget ||
            e.nativeEvent.isComposing
          )
            return;
          const command = reviewShortcut(e);
          if (!command) return;
          e.preventDefault();
          if (writing.current) return;
          if (command === "next" || command === "previous")
            navigate(command === "next" ? 1 : -1);
          else void act(current, command);
        }}
      >
        {focused && (
          <p className="mb-3 text-sm text-slate-300" role="status">
            {visible.length} remaining · J next · K previous · S save · D
            dismiss
          </p>
        )}
        {!visible.length && (
          <p>
            {focused
              ? "Review complete for these filters."
              : "No unsaved results in this group."}
          </p>
        )}
        {visible
          .slice(focused ? index : 0, focused ? index + 1 : limit)
          .map(({ vacancy: v, match, kind }) => (
            <article key={v.id}>
              <strong className="text-teal-200">
                {match.score}% fit · {match.result}
                {kind === "possible" ? " · Possible duplicate" : ""}
              </strong>
              <a
                className="text-xl underline"
                href={v.url}
                target="_blank"
                rel="noreferrer"
              >
                {v.source === "remotive" ? "Remotive" : "Arbeitnow"} · {v.title}{" "}
                ↗
              </a>
              <p>
                {v.company} · {v.region ?? "Location unknown"}{" "}
                {v.mode === "remote" ? "· Remote" : ""}
              </p>
              <small>
                {v.publishedAt
                  ? "Posted " + new Date(v.publishedAt).toLocaleDateString()
                  : "Posting date unavailable"}
              </small>
              <details>
                <summary>Why this result?</summary>
                <p>
                  {match.result === "Exclude"
                    ? "A hard exclusion sets the score to zero."
                    : match.matched +
                      " of " +
                      match.reasons.length +
                      " criteria met, including preferences."}
                </p>
                {match.reasons.map((r, i) => (
                  <p key={i}>
                    {r.rule} · {r.result} · {r.evidence.slice(0, 180)}
                  </p>
                ))}
              </details>
              <div className="flex flex-wrap gap-2">
                <button className="action" onClick={() => void act(v, "save")}>
                  Save link to Review
                </button>
                <button onClick={() => void act(v, "dismiss")}>Dismiss</button>
              </div>
              <details>
                <summary>Dismiss with a reason</summary>
                <div className="flex flex-wrap gap-2">
                  {["Wrong role", "Location", "Pay", "Other"].map((reason) => (
                    <button
                      key={reason}
                      onClick={() => void act(v, "dismiss", reason)}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </details>
            </article>
          ))}
      </div>
      {!focused && visible.length > limit && (
        <button onClick={() => more(limit + 15)}>Show more</button>
      )}
    </section>
  );
}
