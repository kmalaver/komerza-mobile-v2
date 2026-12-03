// Identity verification (Didit): androidx.biometric, pulled by the Didit SDK
// through androidx.credentials, declares the biometric and fingerprint
// permissions. Komerza uses neither, so they are removed from the merged
// manifest (as in v1). Remove this plugin together with the Didit SDK.
const { withAndroidManifest } = require("expo/config-plugins");

const REMOVED_PERMISSIONS = ["android.permission.USE_BIOMETRIC", "android.permission.USE_FINGERPRINT"];

module.exports = function withoutDiditBiometric(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest.$["xmlns:tools"] = manifest.$["xmlns:tools"] ?? "http://schemas.android.com/tools";
    const kept = (manifest["uses-permission"] ?? []).filter(
      (item) => !REMOVED_PERMISSIONS.includes(item.$["android:name"]),
    );
    manifest["uses-permission"] = [
      ...kept,
      ...REMOVED_PERMISSIONS.map((name) => ({ $: { "android:name": name, "tools:node": "remove" } })),
    ];
    return mod;
  });
};
