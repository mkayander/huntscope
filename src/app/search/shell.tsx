"use client";
import { DiscoveryProvider, clearDiscovery } from "./discover";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { browserStore } from "~/lib/job-search/storage";
import { type Workspace, RevisionConflict } from "~/lib/job-search/workspace";
import { features } from "./features";
import "./search.css";

type Session = {
  w: Workspace;
  base: string;
  undo?: () => Promise<boolean>;
  save: (next: Workspace | null) => Promise<boolean>;
};
const Context = createContext<Session | null>(null);
export function useWorkspace() {
  const session = useContext(Context);
  if (!session) throw new Error("Missing search workspace");
  return session;
}
const empty: Workspace = {
  version: 1,
  id: "personal",
  revision: 0,
  profiles: [],
  vacancies: [],
  decisions: [],
  applications: [],
  followUps: [],
};
const at = "2026-01-01T00:00:00Z";
const example: Workspace = {
  ...empty,
  id: "demo",
  profiles: [
    {
      id: "sample",
      roles: ["Accountant"],
      modes: ["remote"],
      required: ["Excel"],
      preferred: [],
    },
  ],
  vacancies: ["Maple Studio", "Alto Press", "Linden Foods"].map(
    (company, i) => ({
      id: String(i),
      company,
      title: "Accountant",
      mode: i === 2 ? "onsite" : "remote",
      description:
        i === 1
          ? "Manage monthly reporting."
          : "Build monthly forecasts in Excel.",
      source: "demo",
      updatedAt: at,
      discoveredAt: at,
    }),
  ),
};
export function Shell({
  demo,
  children,
}: {
  demo: boolean;
  children: React.ReactNode;
}) {
  const [w, set] = useState<Workspace | null>(demo ? example : null);
  const [error, warn] = useState("");
  const [previous, remember] = useState<Workspace>();
  const [busy, lock] = useState(false);
  const { section } = useParams();
  const base = demo ? "/search/demo" : "/search/local";
  useEffect(() => {
    if (demo) return;
    let active = true;
    void browserStore()
      .load(empty.id)
      .then((data) => {
        if (active) set(data ?? empty);
      })
      .catch(() => {
        if (active) warn("Enable site storage and reload, or try the demo.");
      });
    return () => {
      active = false;
    };
  }, [demo]);
  async function save(next: Workspace | null, undo = false) {
    if (!w || busy) return false;
    lock(true);
    warn("");
    try {
      if (demo) set({ ...(next ?? example), revision: w.revision + 1 });
      else if (next)
        set(
          await browserStore().save({
            ...next,
            id: w.id,
            revision: w.revision,
          }),
        );
      else {
        if (w.revision) await browserStore().reset(w.id, w.revision);
        clearDiscovery();
        set({ ...empty });
      }
      remember(!undo && next && section !== "settings" ? w : undefined);
      return true;
    } catch (e) {
      warn(
        e instanceof RevisionConflict
          ? "This search changed in another tab. Reload before editing."
          : "Could not save. Check available storage and try again.",
      );
      return false;
    } finally {
      lock(false);
    }
  }
  return (
    <main className="job-search min-h-screen bg-slate-950 text-slate-100">
      <div
        className={
          section === "board"
            ? "mx-auto max-w-screen-2xl px-4 py-8"
            : "mx-auto max-w-3xl px-5 py-10"
        }
      >
        <header className="flex items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight">
            Huntscope
          </Link>
          <Link href="/">{demo ? "Exit demo" : "All sources"} ↗</Link>
        </header>
        <p className="mt-3 text-sm text-slate-300">
          {demo
            ? "Demo · Changes disappear on reload or exit."
            : "Personal search · Stored in this browser"}
        </p>
        <nav className="my-7 flex flex-wrap gap-2">
          {features.map((f) => (
            <Link
              aria-current={section === f.slug ? "page" : undefined}
              key={f.slug}
              href={base + "/" + f.slug}
            >
              {f.name}
            </Link>
          ))}
        </nav>
        {w && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            {w.profiles.length > 0 && (
              <label className="max-w-full">
                Active profile
                <select
                  disabled={busy}
                  value={w.profiles[0]?.id}
                  onChange={(e) => {
                    const chosen = w.profiles.find(
                      (p) => p.id === e.target.value,
                    );
                    if (chosen)
                      void save({
                        ...w,
                        profiles: [
                          chosen,
                          ...w.profiles.filter((p) => p.id !== chosen.id),
                        ],
                      });
                  }}
                >
                  {w.profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name ?? p.roles.join(", ")}
                      {p.region ? " · " + p.region : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {previous && (
              <button disabled={busy} onClick={() => void save(previous, true)}>
                Undo last change
              </button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mb-4 text-orange-300">
            {error}
          </p>
        )}
        {w ? (
          <Context.Provider
            value={{
              w,
              base,
              save,
              undo: previous ? () => save(previous, true) : undefined,
            }}
          >
            <fieldset disabled={busy} className="min-w-0">
              <DiscoveryProvider>{children}</DiscoveryProvider>
            </fieldset>
          </Context.Provider>
        ) : (
          !error && "Opening search…"
        )}
      </div>
    </main>
  );
}
