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
        <div className="container flex flex-col items-center gap-10 px-4 py-16 pb-28">
          <div className="flex flex-col items-center gap-4 text-center">
            <HuntscopeWordmark />

            <p className="max-w-2xl text-lg text-white/80">
              Set your search criteria and see how each vacancy fits. No account
              required.
            </p>

            <div className="flex flex-wrap justify-center gap-3">
              <Link
                className="rounded-full bg-white px-6 py-3 font-semibold text-black"
                href="/search/local/profile"
              >
                Start or resume search
              </Link>
              <Link
                className="rounded-full border border-white/40 px-6 py-3"
                href="/search/demo/review"
              >
                Try demo
              </Link>
            </div>
            <h2 className="mt-5 font-semibold">Connect career-ops</h2>
            <p className="text-sm text-white/50">
              Local folders stay on your machine. GitHub access is optional and
              scoped to repositories you select.
            </p>
          </div>

          <DataSourcePanel githubConfigured={githubConfigured} />

          <AuthButton />
        </div>
      </main>
    </LandingBackgroundProvider>
  );
}
