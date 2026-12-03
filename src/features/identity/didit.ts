import { withLockSuspended } from "@/features/lock/lock-store";

import type { ProviderResult } from "./identity.types";

/**
 * The Didit capture screens (document and selfie). The SDK is loaded on the
 * first capture, so organizations without the feature never touch it (IDV-59/60).
 * The app goes to the background meanwhile, hence `withLockSuspended`.
 */
export async function captureWithDidit(sessionToken: string, language: string): Promise<ProviderResult> {
  try {
    const didit = await import("@didit-protocol/sdk-react-native");
    const result = await withLockSuspended(() =>
      didit.startVerification(sessionToken, {
        languageCode: language.split("-")[0] || "es",
        showLanguageSelector: false,
        // Back to the app as soon as the capture ends: the app shows the result.
        closeOnComplete: true,
        showCloseButton: true,
        showExitConfirmation: true,
      }),
    );
    if (result.type === "completed" || result.type === "cancelled") return { type: result.type };
    switch (result.error.type) {
      case "sessionExpired":
        return { type: "failed", error: "session_expired" };
      case "networkError":
        return { type: "failed", error: "network" };
      case "cameraAccessDenied":
        return { type: "failed", error: "camera_denied" };
      default:
        return { type: "failed", error: "unknown" };
    }
  } catch (error) {
    console.warn("identity: Didit failed", error);
    return { type: "failed", error: "unknown" };
  }
}
