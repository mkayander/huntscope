"use client";

import Link from "next/link";
import { AuthButton } from "~/app/_components/auth-button";
import { DataSourcePanel } from "~/app/_components/data-source-panel";
import {
  LandingBackgroundCanvas,
  LandingBackgroundProvider,
} from "~/app/_components/landing-background/landing-background-shell";
import { HuntscopeWordmark } from "~/components/brand/huntscope-wordmark";
import { usePageShellTheme } from "~/hooks/use-page-shell-theme";

type LandingPageProps = {
  githubConfigured: boolean;
};

export function LandingPage({ githubConfigured }: LandingPageProps) {
  usePageShellTheme("landing");

  return (
    <LandingBackgroundProvider>
      <LandingBackgroundCanvas />

      <main className="min-h-app-viewport relative isolate flex flex-col items-center text-white">
        <div className="container flex flex-col items-center gap-7 px-4 py-10 pb-20">
          <div className="flex flex-col items-center gap-4 text-center">
            <HuntscopeWordmark />

            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Your Career Ops dashboard
            </h1>
            <p className="max-w-xl text-white/75">
              See applications, scores and pipeline activity directly from your
              existing files.
            </p>
          </div>
          <DataSourcePanel githubConfigured={githubConfigured} />
          {githubConfigured && <AuthButton />}
          <div className="flex w-full max-w-3xl flex-wrap items-center justify-center gap-4 border-t border-white/15 pt-6 text-sm">
            <span className="text-white/70">Prefer a browser-only search?</span>
            <Link
              className="underline underline-offset-4"
              href="/search/local/resume"
            >
              Start or resume search
            </Link>
            <Link
              className="underline underline-offset-4"
              href="/search/demo/review"
            >
              Try demo
            </Link>
          </div>
        </div>
      </main>
    </LandingBackgroundProvider>
  );
}
