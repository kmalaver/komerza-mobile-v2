import type { ConfigContext, ExpoConfig } from "expo/config";

import pkg from "./package.json";

const variants = {
  development: {
    id: "com.komerza.app.dev",
    name: "Komerza (Dev)",
    scheme: "komerza-dev",
    apiUrl: "https://dev-api.komerza.com",
    mediaUrl: "https://media.staging.komerza.co",
  },
  staging: {
    id: "com.komerza.app.staging",
    name: "Komerza (Staging)",
    scheme: "komerza-staging",
    apiUrl: "https://staging-api.komerza.com",
    mediaUrl: "https://media.staging.komerza.co",
  },
  production: {
    id: "com.komerza.app",
    name: "Komerza",
    scheme: "komerza",
    apiUrl: "https://api.komerza.com",
    mediaUrl: "https://media.komerza.co",
  },
};

export type AppVariant = keyof typeof variants;

const variant = (process.env.APP_VARIANT ?? "production") as AppVariant;
if (!(variant in variants)) {
  throw new Error(
    `Unknown APP_VARIANT "${variant}". Expected one of: ${Object.keys(variants).join(", ")}`,
  );
}
const v = variants[variant];

// Same OneSignal app for every variant, as in v1 (staging and production shared it).
const oneSignalAppId = "4ab4b776-88f8-478b-a6a9-4c097f32ca89";

// Local backend: put API_URL=http://localhost:8080 in .env.local (gitignored)
// and run `adb reverse tcp:8080 tcp:8080 && adb reverse tcp:8085 tcp:8085`.
// Development only, so a stray env var can't leak into a release build.
const apiUrl = (variant === "development" && process.env.API_URL) || v.apiUrl;

// 1.2.3 -> 10203. Google Play requires versionCode to increase on every upload.
function toVersionCode(version: string): number {
  const [major, minor, patch] = version.split(".").map(Number);
  if ([major, minor, patch].some((n) => !Number.isInteger(n)) || minor > 99 || patch > 99) {
    throw new Error(`Version "${version}" must be MAJOR.MINOR.PATCH with MINOR and PATCH <= 99`);
  }
  return major * 10000 + minor * 100 + patch;
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: v.name,
  slug: "komerza",
  scheme: v.scheme,
  version: pkg.version,
  ios: {
    ...config.ios,
    bundleIdentifier: v.id,
  },
  android: {
    ...config.android,
    package: v.id,
    versionCode: toVersionCode(pkg.version),
  },
  plugins: [
    // OneSignal's plugin must come first. Android only for now (iOS has no NSE/app group set up).
    ["onesignal-expo-plugin", { mode: variant === "development" ? "development" : "production" }],
    ...(config.plugins ?? []),
    "./plugins/with-android-release-signing.js",
    // identity verification: after the Didit plugin (app.json).
    "./plugins/without-didit-biometric.js",
  ],
  extra: {
    ...config.extra,
    variant,
    apiUrl,
    // Public base URL of uploaded files: `${mediaUrl}/${file_path}`.
    mediaUrl: v.mediaUrl,
    oneSignalAppId,
  },
});
