"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import { fetchRemote } from "~/lib/job-search/sources/remotive";
import { Countdown, Results, filterKey, migrateFilters } from "./results";
import Link from "next/link";
import type { Vacancy } from "~/lib/job-search/workspace";
import { fetchArbeitnow, FeedError } from "~/lib/job-search/sources/arbeitnow";
import { batch, retryAt } from "~/lib/job-search/sources/discovery";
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
  for (const key of Object.keys(localStorage))
    if (key === filterKey || key.startsWith(filterKey + "."))
      localStorage.removeItem(key);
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
  const [loaded, markLoaded] = useState(false);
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
            markLoaded(false);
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
            markLoaded(true);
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
        if (!s.enabled) {
          show([]);
          markLoaded(false);
        }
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
  return { state, posts, loaded, busy, message, refresh };
}
export function DiscoveryProvider({ children }: { children: React.ReactNode }) {
  const { w, base } = useWorkspace();
  const profile = w.profiles[0]?.id;
  useEffect(() => {
    if (base === "/search/local" && profile) migrateFilters(w.id, profile);
  }, [w.id, profile, base]);
  const value = { local: useFeed(false), remote: useFeed(true) };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useDiscovery() {
  return useContext(Context)!;
}
export function Discover() {
  const { w, base } = useWorkspace();
  const { local, remote } = useContext(Context)!;
  const [source, pick] = useState("Arbeitnow");
  const worldwide = source === "Remotive";
  const feed = worldwide ? remote : local;
  const { state: s, posts, busy, message, refresh } = feed;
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
      <p className="mb-4 text-sm">
        Results combine enabled feeds.{" "}
        <a
          className="underline"
          href="https://www.arbeitnow.com/"
          rel="noreferrer"
          target="_blank"
        >
          Arbeitnow
        </a>{" "}
        · {local.state.enabled ? "On" : "Off"} / Remotive ·{" "}
        {remote.state.enabled ? "On" : "Off"}. Manage each source below.
      </p>
      <article>
        <label>
          Job source
          <select
            value={source}
            onChange={(e) => {
              pick(e.target.value);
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
        {s.enabled && <Countdown until={s.next} />}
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
      {(local.posts.length > 0 || remote.posts.length > 0) && (
        <Results
          key={w.profiles[0]?.id}
          local={local.posts}
          remote={remote.posts}
        />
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
