"use client";

import Link from "next/link";

import { Button } from "~/components/ui/button";
import { LANDING_CTA_BUTTON_CLASS } from "~/app/_components/panel-loading-skeleton";
import { DASHBOARD_PATH } from "~/lib/routes";
import { cn } from "~/lib/utils";

type OpenDashboardButtonProps = {
  source?: "GitHub" | "local folder";
  onNavigate?: () => void;
  className?: string;
};

export function OpenDashboardButton({
  source,
  onNavigate,
  className,
}: OpenDashboardButtonProps) {
  return (
    <Button
      asChild
      variant="brand"
      size="cta"
      className={cn(LANDING_CTA_BUTTON_CLASS, className)}
    >
      <Link
        href={DASHBOARD_PATH}
        aria-label={source ? "Open dashboard from " + source : undefined}
        onNavigate={onNavigate}
      >
        Open dashboard
      </Link>
    </Button>
  );
}
