"use client";

import { ActionButtonRow } from "~/app/_components/action-button-row";
import { ButtonLoadingIcon } from "~/app/_components/button-loading-icon";
import { InstallPwaButton } from "~/app/_components/install-pwa-button";
import { OpenDashboardButton } from "~/app/_components/open-dashboard-button";
import { DataPreview } from "~/app/_components/data-preview";
import {
  PanelDescriptionSlot,
  PanelPrimaryActionSlot,
  StableButtonLabel,
} from "~/app/_components/panel-content-slots";
import {
  PanelButtonSkeleton,
  PanelDescriptionSkeleton,
  PanelInstallHintSkeleton,
  LANDING_CTA_BUTTON_CLASS,
} from "~/app/_components/panel-loading-skeleton";
import {
  PanelSection,
  panelTitleClassName,
} from "~/app/_components/panel-section";
import { Button } from "~/components/ui/button";
import { useHasMounted } from "~/hooks/use-has-mounted";
import { useCareerOpsDataSource } from "~/hooks/use-career-ops-data-source";

type LocalRepoPanelProps = {
  variant?: "landing" | "dashboard";
};

export function LocalRepoPanel({ variant = "landing" }: LocalRepoPanelProps) {
  const hasMounted = useHasMounted();
  const { localRepo, preferSource } = useCareerOpsDataSource();
  const {
    state,
    isRefreshing,
    watchingDisk,
    installedPwa,
    pickDirectory,
    refresh,
    disconnect,
  } = localRepo;

  const titleClassName = panelTitleClassName(variant);
  const isLanding = variant === "landing";
  const primaryButtonSize = isLanding ? "cta" : "pill";
  const isLoading = !hasMounted || state.status === "loading";

  if (state.status === "connected") {
    return (
      <PanelSection variant={variant}>
        <div className="flex flex-col gap-2">
          <h2 className={titleClassName}>Local Career Ops folder</h2>
          <p className="font-mono text-sm wrap-anywhere text-white/80">
            {state.preview.directoryName}
          </p>
          <p className="text-xs text-white/50">
            Last refreshed{" "}
            {new Date(state.preview.lastRefreshedAt).toLocaleString()}
            {state.preview.source === "directory" && watchingDisk
              ? " · watching for disk changes"
              : ""}
            {state.preview.source === "launched-file"
              ? " · opened from the OS"
              : ""}
            {installedPwa ? " · installed app mode" : ""}
          </p>
        </div>

        {isLanding ? (
          <>
            <InstallPwaButton />
            <DataPreview
              filePath={state.preview.filePath}
              preview={state.preview.preview}
              sourceLabel="local disk"
            />
            <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
              <OpenDashboardButton
                source="local folder"
                onNavigate={() => preferSource("local")}
                className="w-full min-w-0"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="brandSecondary"
                  size="pill"
                  className="w-full min-w-0"
                  disabled={isRefreshing}
                  onClick={() => void refresh()}
                >
                  <ButtonLoadingIcon isLoading={isRefreshing} />
                  <StableButtonLabel labels={["Refresh", "Refreshing…"]}>
                    {isRefreshing ? "Refreshing…" : "Refresh"}
                  </StableButtonLabel>
                </Button>
                <Button
                  type="button"
                  variant="brandSecondary"
                  size="pill"
                  className="w-full min-w-0"
                  onClick={() => void pickDirectory()}
                >
                  Change folder
                </Button>
              </div>
              <Button
                type="button"
                variant="brandSecondary"
                size="pill"
                className="w-full min-w-0"
                onClick={() => void disconnect()}
              >
                Disconnect
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-white/60">
            Reading `data/applications.md`, `data/pipeline.md`, and `reports/`
            from your career-ops project root. No GitHub sign-in is required.
          </p>
        )}

        {!isLanding ? (
          <ActionButtonRow>
            <Button
              type="button"
              variant="brandSecondary"
              size="pill"
              disabled={isRefreshing}
              onClick={() => void refresh()}
            >
              <ButtonLoadingIcon isLoading={isRefreshing} />
              <StableButtonLabel labels={["Refresh", "Refreshing…"]}>
                {isRefreshing ? "Refreshing…" : "Refresh"}
              </StableButtonLabel>
            </Button>
            <Button
              type="button"
              variant="brandSecondary"
              size="pill"
              onClick={() => void pickDirectory()}
            >
              Change folder
            </Button>
            <Button
              type="button"
              variant="brandSecondary"
              size="pill"
              onClick={() => void disconnect()}
            >
              Disconnect
            </Button>
          </ActionButtonRow>
        ) : null}
      </PanelSection>
    );
  }

  if (state.status === "unsupported") {
    return (
      <PanelSection variant={variant}>
        <h2 className={titleClassName}>Local Career Ops folder</h2>
        <PanelDescriptionSlot variant={variant}>
          <p className="text-sm text-white/70">
            Folder picking is not supported in this browser. Use Chrome or Edge
            on desktop, or connect a GitHub repository below if available.
          </p>
        </PanelDescriptionSlot>
      </PanelSection>
    );
  }

  return (
    <PanelSection variant={variant}>
      <h2 className={titleClassName}>Local Career Ops folder</h2>

      <PanelDescriptionSlot variant={variant}>
        {isLoading ? (
          <PanelDescriptionSkeleton centered={isLanding} />
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-white/70">
              Choose the folder containing applications.md or pipeline.md,
              directly or under data/. Files stay on this device. No account
              needed.
            </p>

            {state.status === "permission-required" ? (
              <p role="status" className="text-sm wrap-anywhere text-amber-200">
                Permission is required to read {state.directoryName} again.
                Choose Open local folder to re-authorize.
              </p>
            ) : null}

            {state.status === "error" ? (
              <p role="alert" className="text-sm wrap-anywhere text-red-200">
                {state.message} Choose the data folder or try another source.
              </p>
            ) : null}
          </div>
        )}
      </PanelDescriptionSlot>

      {isLanding ? (
        isLoading ? (
          <PanelInstallHintSkeleton centered />
        ) : (
          <InstallPwaButton />
        )
      ) : null}

      <PanelPrimaryActionSlot centered={isLanding}>
        {isLoading ? (
          <PanelButtonSkeleton variant={variant} centered={isLanding} />
        ) : (
          <Button
            type="button"
            variant="brand"
            size={primaryButtonSize}
            className={isLanding ? LANDING_CTA_BUTTON_CLASS : undefined}
            onClick={() => void pickDirectory()}
          >
            Open local folder
          </Button>
        )}
      </PanelPrimaryActionSlot>
    </PanelSection>
  );
}
