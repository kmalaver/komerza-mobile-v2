import * as Application from "expo-application";
import Constants from "expo-constants";

type Extra = {
  variant: "development" | "staging" | "production";
  apiUrl: string;
  mediaUrl: string;
  oneSignalAppId: string;
};

const extra = Constants.expoConfig?.extra as Extra;

export const appInfo = {
  variant: extra.variant,
  apiUrl: extra.apiUrl,
  mediaUrl: extra.mediaUrl,
  oneSignalAppId: extra.oneSignalAppId,
  // Read from the installed binary, so they always match what was built.
  version: Application.nativeApplicationVersion ?? "0.0.0",
  buildNumber: Application.nativeBuildVersion ?? "0",
};

export const versionLabel =
  `v${appInfo.version} (${appInfo.buildNumber})` +
  (appInfo.variant === "production" ? "" : ` · ${appInfo.variant}`);

// TODO: confirm with the product team; placeholder until there's a real page.
/** Opened by "Contáctanos" on the pairing screen, for people not using Komerza yet. */
export const CONTACT_URL = "https://komerza.co";
