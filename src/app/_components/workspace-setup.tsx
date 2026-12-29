"use client";
import { useState, useRef } from "react";
import { Copy, Check } from "lucide-react";
import {
  setupGuide,
  setupPrompt,
  setupLink,
  verifiedAgents,
} from "~/lib/career-ops/setup";

export function WorkspaceSetup() {
  const [state, set] = useState<"idle" | "manual" | "copied">("idle");
  const field = useRef<HTMLTextAreaElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(setupPrompt);
      set("copied");
    } catch {
      set("manual");
      if (details.current) details.current.open = true;
      field.current?.focus();
      field.current?.select();
    }
  }
  return (
    <section
      aria-labelledby="setup-title"
      className="w-full max-w-4xl rounded-2xl border border-white/15 bg-black/30 p-5 sm:p-6"
    >
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="max-w-lg">
          <h2 id="setup-title" className="text-lg font-semibold">
            Keep your workspace across sessions
          </h2>
          <p className="mt-1 text-sm leading-6 text-white/75">
            Paste the prompt into a coding agent to set up a private GitHub
            repository. You choose which personal files to upload.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          {state === "copied" ? (
            <Check aria-hidden size={16} />
          ) : (
            <Copy aria-hidden size={16} />
          )}
          {state === "copied" ? "Prompt copied" : "Copy setup prompt"}
        </button>
      </div>
      <div role="status" className="mt-2 text-sm text-teal-200">
        {state === "manual"
          ? "Select and copy the prompt below."
          : state === "copied"
            ? "Paste into Codex, Claude Code or another coding agent."
            : ""}
      </div>
      {verifiedAgents.map((agent) => (
        <a
          key={agent}
          className="hidden underline md:inline"
          href={setupLink(agent)}
        >
          Open in {agent}
        </a>
      ))}
      <p className="text-sm leading-6 text-white/80">
        Need a repository for your cloud agent?{" "}
        <a
          className="font-medium text-teal-200 underline underline-offset-4"
          href="https://github.com/mkayander/career-ops-data-template/generate"
          target="_blank"
          rel="noreferrer"
        >
          Create private workspace
        </a>{" "}
        on GitHub. Select <strong>Private</strong> before creating it, then open
        the new repository in your agent and paste the prompt. To keep data on
        this device, use Open local folder instead.
      </p>
      <details ref={details} className="mt-3 text-sm text-white/80">
        <summary className="cursor-pointer underline-offset-4 hover:underline">
          Review prompt and cloud setup
        </summary>
        <textarea
          aria-label="Setup prompt"
          readOnly
          ref={field}
          value={setupPrompt}
          className="my-4 block h-44 w-full rounded-lg border border-white/20 bg-black/40 p-3 font-mono text-xs leading-5 text-white"
        />
        <p>
          Use Git, Node 24, npm and authenticated GitHub CLI in a trusted POSIX
          environment (WSL on Windows). For an existing private workspace, open
          its checkout and paste the same prompt to restore it.
        </p>
        <a
          href={setupGuide}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block underline"
        >
          Inspect the pinned setup guide ↗
        </a>
      </details>
    </section>
  );
}
