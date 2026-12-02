import type { IconName, IconStateTone, TagProps } from "@/components/ui";
import type { Messages } from "@/shared/i18n";

import type { MovementCategory, ReviewStatus } from "./operations.types";

/** Icon and tint per category (Figma "movement-card" / "icon-state"). */
export const CATEGORY_LOOK: Record<MovementCategory, { icon: IconName; tone: IconStateTone }> = {
  income: { icon: "arrow_upward", tone: "success" },
  withdrawal: { icon: "arrow_downward", tone: "error" },
  expense: { icon: "money_off", tone: "neutral" },
};

/** Review status as a tag (OPS-09). Built in render, so the label follows the app language. */
export function statusTag(status: ReviewStatus, t: Messages): TagProps {
  const label = t.operations.status[status];
  if (status === "approved") return { label, tone: "success", icon: "check_circle" };
  if (status === "rejected") return { label, tone: "error", icon: "close" };
  return { label, tone: "warning", icon: "warning" };
}
