import type { IconName } from "@/components/ui/icon";

export type SyncIndicator = {
  state: "issues" | "offline" | "pending" | "synced";
  icon: IconName;
  /** New issues the user hasn't seen. */
  showDot: boolean;
};

/** The header's sync button: issues first, then whether anything waits to go up. Pure. */
export function getSyncIndicator({
  online,
  pending,
  unseenIssues,
}: {
  online: boolean;
  pending: number;
  unseenIssues: number;
}): SyncIndicator {
  if (unseenIssues > 0) return { state: "issues", icon: "sync_problem", showDot: true };
  if (pending > 0) return online ? { state: "pending", icon: "cloud_upload", showDot: false } : { state: "offline", icon: "cloud_off", showDot: false };
  return { state: "synced", icon: "cloud_done", showDot: false };
}
