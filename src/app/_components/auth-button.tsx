"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { FeedbackRegion } from "~/app/_components/feedback-region";
import { ButtonLoadingIcon } from "~/app/_components/button-loading-icon";
import { StableButtonLabel } from "~/app/_components/panel-content-slots";
import {
  AUTH_BUTTON_LABELS,
  AUTH_BUTTON_LABELS_COMPACT_SIGNED_IN,
  AUTH_BUTTON_LABELS_COMPACT_SIGNED_OUT,
  LANDING_CTA_BUTTON_CLASS,
  PanelButtonSkeleton,
} from "~/app/_components/panel-loading-skeleton";
import { Button } from "~/components/ui/button";
import { useCareerOpsDataSource } from "~/hooks/use-career-ops-data-source";
import { useHomeShell } from "~/hooks/use-home-shell";
import { useHasMounted } from "~/hooks/use-has-mounted";
import { authClient } from "~/lib/auth-client";
import { performSignOut } from "~/lib/auth/sign-out";
import { useGitHubInstallStatus } from "~/hooks/use-github-install-status";
import { cn } from "~/lib/utils";

type AuthButtonProps = {
  variant?: "landing" | "compact";
};

export function AuthButton({ variant = "landing" }: AuthButtonProps) {
  const hasMounted = useHasMounted();
  const queryClient = useQueryClient();
  const { activeSource, hasGitHubSource } = useCareerOpsDataSource();
  const { isSignedIn: initialIsSignedIn, userLabel: initialUserLabel } =
    useHomeShell();
  const { data: session, isPending } = authClient.useSession();
  const { clearGitHubInstallStatus } = useGitHubInstallStatus();
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isAuthenticated =
    Boolean(session?.user) || (!hasMounted && initialIsSignedIn);
  const displayUserLabel =
    session?.user?.name ?? session?.user?.email ?? initialUserLabel;
  const showAuthSkeleton = !initialIsSignedIn && (!hasMounted || isPending);

  const buttonLabel =
    isPending && !initialIsSignedIn
      ? "Loading session"
      : isAuthenticated
        ? isSigningOut
          ? "Signing out"
          : "Sign out"
        : isSigningIn
          ? "Redirecting to GitHub"
          : "Sign in with GitHub";

  const isAuthActionBusy = isSigningIn || isSigningOut;
  const isBusy =
    isAuthActionBusy || (isPending && !isAuthenticated && !initialIsSignedIn);

  const feedbackErrorTitle = signOutError
    ? "Could not sign out"
    : signInError
      ? "Could not sign in with GitHub"
      : null;
  const feedbackErrorMessage = signOutError ?? signInError;

  const isCompact = variant === "compact";
  const buttonSize = isCompact ? "pillSm" : "cta";
  const buttonClassName = isCompact
    ? "w-auto max-w-none shrink-0"
    : `w-full max-w-sm ${LANDING_CTA_BUTTON_CLASS}`;
  const stableButtonLabels = isCompact
    ? isAuthenticated
      ? AUTH_BUTTON_LABELS_COMPACT_SIGNED_IN
      : AUTH_BUTTON_LABELS_COMPACT_SIGNED_OUT
    : AUTH_BUTTON_LABELS;

  if (showAuthSkeleton && !isCompact) {
    return (
      <div className="flex w-full max-w-md flex-col items-center gap-4">
        <PanelButtonSkeleton
          variant="landing"
          centered
          className="w-full max-w-sm"
        />
      </div>
    );
  }

  if (showAuthSkeleton && isCompact) {
    return (
      <Button
        type="button"
        variant="brandSecondary"
        size="pillSm"
        disabled
        className="whitespace-nowrap"
      >
        <ButtonLoadingIcon isLoading />
        <span>…</span>
      </Button>
    );
  }

  return (
    <div
      className={cn(
        isCompact
          ? "relative flex shrink-0 items-center gap-2"
          : "flex w-full max-w-md flex-col items-center gap-4",
      )}
    >
      {isAuthenticated && !isCompact ? (
        <div
          className="flex min-h-10 w-full items-center justify-center text-center text-2xl text-white"
          aria-live="polite"
        >
          <p>
            Logged in as <span className="break-all">{displayUserLabel}</span>
          </p>
        </div>
      ) : null}

      {isAuthenticated && isCompact ? (
        <p className="hidden max-w-[10rem] truncate text-right text-xs text-white/60 sm:block">
          {displayUserLabel}
        </p>
      ) : null}

      <Button
        type="button"
        variant={isAuthenticated ? "brandSecondary" : "brand"}
        size={buttonSize}
        className={buttonClassName}
        disabled={isBusy}
        aria-busy={isBusy}
        onClick={() => {
          if (isAuthenticated) {
            setSignOutError(null);
            setIsSigningOut(true);
            void performSignOut({
              queryClient,
              clearGitHubInstallStatus,
              clearGitHubCache:
                activeSource?.kind === "github" || hasGitHubSource,
            })
              .then((result) => {
                if (!result.ok) {
                  setSignOutError(result.errorMessage);
                }
              })
              .catch(() => {
                setSignOutError("Sign-out failed. Try again.");
              })
              .finally(() => {
                setIsSigningOut(false);
              });
            return;
          }

          setSignInError(null);
          clearGitHubInstallStatus();
          setIsSigningIn(true);
          void authClient.signIn
            .social({
              provider: "github",
              callbackURL: "/",
            })
            .then(({ error }) => {
              if (error) {
                setSignInError(
                  error.message ??
                    "GitHub sign-in failed. Check your OAuth app callback URL and try again.",
                );
                setIsSigningIn(false);
              }
            })
            .catch(() => {
              setSignInError(
                "GitHub sign-in failed. Check your OAuth app callback URL and try again.",
              );
              setIsSigningIn(false);
            });
        }}
      >
        <ButtonLoadingIcon isLoading={isBusy} />
        <StableButtonLabel labels={stableButtonLabels}>
          {buttonLabel}
        </StableButtonLabel>
      </Button>

      {isCompact && feedbackErrorMessage ? (
        <FeedbackRegion
          reserveSpace={false}
          errorTitle={feedbackErrorTitle}
          errorMessage={feedbackErrorMessage}
          className="absolute top-full right-0 z-50 mt-2 w-72"
        />
      ) : null}

      {!isCompact ? (
        <FeedbackRegion
          errorTitle={feedbackErrorTitle}
          errorMessage={feedbackErrorMessage}
        />
      ) : null}
    </div>
  );
}
