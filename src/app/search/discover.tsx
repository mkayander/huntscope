"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useEffectEvent,
  useRef,
  useMemo,
} from "react";
import { fetchRemote } from "~/lib/job-search/sources/remotive";
import Link from "next/link";
import type { Vacancy } from "~/lib/job-search/workspace";
import { fetchArbeitnow, FeedError } from "~/lib/job-search/sources/arbeitnow";
import {
  batch,
  ranked,
  retryAt,
  bookmark,
} from "~/lib/job-search/sources/discovery";
import { useWorkspace } from "./shell";

const remoteKey = "huntscope.discovery.remotive.v1";
const localKey = "huntscope.discovery.arbeitnow.v1";
type State = {
  enabled: boolean;
  ids: string[];
  next: number;
  last?: number;
  fresh?: number;
  repeats?: number;
  rejected?: number;
  error?: string;
};
const initial: State = { enabled: false, ids: [], next: 0 };
function read(key: string): State {
  const value = localStorage.getItem(key);
  return value ? (JSON.parse(value) as State) : initial;
}
export function clearDiscovery() {
  localStorage.removeItem(localKey);
  localStorage.removeItem(remoteKey);
}
const Context = createContext<{
  local: ReturnType<typeof useFeed>;
  remote: ReturnType<typeof useFeed>;
} | null>(null);
function useFeed(remote: boolean) {
  const key = remote ? remoteKey : localKey;
  const interval = remote ? 21600000 : 60000;
  const { w, base } = useWorkspace();
  const [state, set] = useState(initial);
  const [posts, show] = useState<Vacancy[]>([]);
  const [busy, lock] = useState(false);
  const [message, tell] = useState("");
  const running = useRef(false);
  const active = useRef(true);
  const ready = base === "/search/local" && !!w.profiles.length;
  function write(s: State) {
    localStorage.setItem(key, JSON.stringify(s));
    set(s);
  }
  async function refresh(action: "enable" | "pause" | "open" | "manual") {
    if (!ready || running.current) return;
    running.current = true;
    lock(true);
    tell("");
    try {
      await navigator.locks.request(
        key,
        { ifAvailable: true },
        async (token) => {
          if (!token) {
            tell("Another tab is refreshing. Try again shortly.");
            return;
          }
          const current = read(key);
          if (action === "pause") {
            write({ ...current, enabled: false });
            show([]);
            return;
          }
          const s =
            action === "enable" ? { ...current, enabled: true } : current;
          if (!s.enabled) {
            set(s);
            return;
          }
          if (Date.now() < s.next) {
            write(s);
            tell("Next request after " + new Date(s.next).toLocaleString());
            return;
          }
          write({ ...s, next: Date.now() + interval });
          try {
            const result = remote
              ? await fetchRemote()
              : await fetchArbeitnow();
            if (!active.current || !read(key).enabled) return;
            const { fresh, repeats, ids } = batch(w, result.vacancies, s.ids);
            write({
              enabled: true,
              last: Date.now(),
              next: Date.now() + interval,
              fresh,
              repeats,
              ids,
              rejected: result.rejected.length,
            });
            show(result.vacancies);
          } catch (e) {
            if (!active.current || !read(key).enabled) return;
            const error = e instanceof FeedError ? e.kind : "unexpected";
            write({
              ...s,
              error,
              next: Math.max(Date.now() + interval, retryAt(e, Date.now())),
            });
          }
        },
      );
    } catch {
      tell(
        "Discovery requires browser storage and Web Locks. Enable them and reload.",
      );
    } finally {
      running.current = false;
      lock(false);
    }
  }
  const start = useEffectEvent(refresh);
  useEffect(() => {
    active.current = true;
    function sync() {
      try {
        const s = read(key);
        set(s);
        if (!s.enabled) show([]);
      } catch {
        tell("Allow site storage to use discovery.");
      }
    }
    function changed(event: StorageEvent) {
      if (event.key === key || event.key === null) sync();
    }
    window.addEventListener("storage", changed);
    if (base === "/search/local") sync();
    if (ready) void start("open");
    return () => {
      active.current = false;
      window.removeEventListener("storage", changed);
    };
  }, [base, ready, key]);
  return { state, posts, busy, message, refresh };
}
export function DiscoveryProvider({ children }: { children: React.ReactNode }) {
  const value = { local: useFeed(false), remote: useFeed(true) };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function Discover() {
  const { w, base, save } = useWorkspace();
  const { local, remote } = useContext(Context)!;
  const [source, pick] = useState("Arbeitnow");
  const worldwide = source === "Remotive";
  const feed = worldwide ? remote : local;
  const { state: s, posts, busy, message, refresh } = feed;
  const rows = useMemo(() => ranked(w, posts), [w, posts]);
  const [limit, more] = useState(15);
  const [filter, choose] = useState("All");
  const visible = rows.filter(
    (r) => filter === "All" || filter === r.match.result,
  );
  if (base === "/search/demo")
    return (
      <Link className="action" href="/search/local/profile">
        Start a personal search to enable discovery
      </Link>
    );
  if (!w.profiles.length)
    return (
      <Link className="action" href={base + "/profile"}>
        Create a profile first
      </Link>
    );
  return (
    <>
      <article>
        <label>
          Job source
          <select
            value={source}
            onChange={(e) => {
              pick(e.target.value);
              choose("All");
              more(15);
            }}
          >
            <option>Arbeitnow</option>
            <option>Remotive</option>
          </select>
        </label>
        {worldwide ? (
          <>
            <h2 className="text-xl">Remote jobs from Remotive</h2>
            <p>
              Listings are delayed 24 hours. Enable to load up to 100 jobs on
              opening, at most once every six hours. Remotive receives your IP
              address. Only saved links and refresh metadata persist. Switching
              views does not pause a source.
            </p>
            <a
              href="https://remotive.com/remote-jobs/api"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Remotive terms ↗
            </a>
          </>
        ) : (
          <>
            <h2 className="text-xl">
              European jobs from{" "}
              <a
                className="underline"
                href="https://www.arbeitnow.com/"
                target="_blank"
                rel="noreferrer"
              >
                Arbeitnow ↗
              </a>
            </h2>
            <p>
              For personal, non-commercial use. Enabling this source loads the
              latest page when you open your search. Arbeitnow receives your IP
              address. Matching stays in your browser. Listings disappear when
              you leave the workspace. Saved links remain in Review.
            </p>
            <a
              className="underline"
              href="https://www.arbeitnow.com/terms"
              target="_blank"
              rel="noreferrer"
            >
              Provider terms ↗
            </a>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => void refresh(s.enabled ? "pause" : "enable")}
          >
            {s.enabled ? "Pause" : "Enable " + source}
          </button>
          {s.enabled && (
            <button disabled={busy} onClick={() => void refresh("manual")}>
              {s.error ? "Retry" : "Refresh now"}
            </button>
          )}
        </div>
        <div role="status">
          {busy ? "Refreshing…" : message}
          {s.last && (
            <p>
              Last success · {new Date(s.last).toLocaleString()} · {s.fresh} new
              · {s.repeats} repeats · {s.rejected} invalid
            </p>
          )}
          {s.enabled && s.error && (
            <p role="alert">
              Refresh failed ({s.error}). Retry after{" "}
              {new Date(s.next).toLocaleString()}.
            </p>
          )}
        </div>
      </article>
      {s.enabled && posts.length > 0 && (
        <>
          <label>
            Results
            <select
              value={filter}
              onChange={(e) => {
                choose(e.target.value);
                more(15);
              }}
            >
              {["All", "Match", "Review", "Exclude"].map((k) => (
                <option key={k} value={k}>
                  {k} (
                  {k === "All"
                    ? rows.length
                    : rows.filter((r) => r.match.result === k).length}
                  )
                </option>
              ))}
            </select>
          </label>
          {!visible.length && <p>No unsaved results in this group.</p>}
          {visible.slice(0, limit).map(({ vacancy: v, match, kind }) => (
            <article key={v.id}>
              <strong>
                {match.result}
                {kind === "possible" ? " · Possible duplicate" : ""}
              </strong>
              <a
                className="text-xl underline"
                href={v.url}
                target="_blank"
                rel="noreferrer"
              >
                {source} · {v.title} ↗
              </a>
              <p>
                {v.company} · {v.region ?? "Location unknown"}
              </p>
              <details>
                <summary>Why this result?</summary>
                {match.reasons.map((r, i) => (
                  <p key={i}>
                    {r.rule} · {r.result} · {r.evidence.slice(0, 180)}
                  </p>
                ))}
              </details>
              <button onClick={() => void save(bookmark(w, v))}>
                Save link to Review
              </button>
            </article>
          ))}
          {visible.length > limit && (
            <button onClick={() => more(limit + 15)}>Show more</button>
          )}
        </>
      )}
      {s.enabled &&
        s.last &&
        !posts.length &&
        !busy &&
        !s.error &&
        !message && <p>No listings returned.</p>}
    </>
  );
}
