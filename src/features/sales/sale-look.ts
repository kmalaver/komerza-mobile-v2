import type { IconName, IconStateTone, TagProps } from "@/components/ui";
import type { Messages } from "@/shared/i18n";

import type { ReviewStatus, SaleStatus, SemaphoreStatus } from "./sales.types";

/** SALE-15 as a tag, in legacy's colors (paid off is green, as in Figma). Built in render, so the label follows the app language. */
export function saleStatusTag(status: SaleStatus, t: Messages): TagProps {
  const label = t.sales.status[status];
  if (status === "activeWithPayment") return { label, tone: "warning", icon: "attach_money" };
  if (status === "void") return { label, tone: "error", icon: "close" };
  return { label, tone: "success", icon: "check" };
}

/** SALE-20: Figma "icon-state" for the semaphore (ahead, approaching, past due). */
export const SEMAPHORE_LOOK: Record<SemaphoreStatus, { icon: IconName; tone: IconStateTone }> = {
  advanced: { icon: "event_available", tone: "info" },
  onTime: { icon: "event_available", tone: "success" },
  nearLate: { icon: "event_upcoming", tone: "warning" },
  late: { icon: "event_busy", tone: "error" },
};

/** An application's review status (feminine in Spanish: "solicitud"). */
export function reviewStatusTag(status: ReviewStatus, t: Messages): TagProps {
  const label = t.operations.status[status];
  if (status === "approved") return { label, tone: "success", icon: "check_circle" };
  if (status === "rejected") return { label, tone: "error", icon: "close" };
  return { label, tone: "warning", icon: "warning" };
}
