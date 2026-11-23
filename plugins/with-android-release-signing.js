// Signs Android release builds with the upload key configured in ~/.gradle/gradle.properties
// (KOMERZA_UPLOAD_STORE_FILE, KOMERZA_UPLOAD_KEY_ALIAS, KOMERZA_UPLOAD_STORE_PASSWORD,
// KOMERZA_UPLOAD_KEY_PASSWORD). Falls back to the debug key when they are not set.
const { withAppBuildGradle } = require("expo/config-plugins");

const MARKER = "// komerza-release-signing";

const RELEASE_SIGNING_CONFIG = `
        ${MARKER}
        if (project.hasProperty("KOMERZA_UPLOAD_STORE_FILE")) {
            release {
                storeFile file(KOMERZA_UPLOAD_STORE_FILE)
                storePassword KOMERZA_UPLOAD_STORE_PASSWORD
                keyAlias KOMERZA_UPLOAD_KEY_ALIAS
                keyPassword KOMERZA_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SIGNING_LINE =
  'signingConfig project.hasProperty("KOMERZA_UPLOAD_STORE_FILE") ? signingConfigs.release : signingConfigs.debug';

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const withConfig = gradle.replace(/signingConfigs\s*\{/, (match) => match + RELEASE_SIGNING_CONFIG);
  const withBuildType = withConfig.replace(
    /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
    (_, before) => before + RELEASE_SIGNING_LINE,
  );

  if (withConfig === gradle || withBuildType === withConfig) {
    throw new Error("with-android-release-signing: app/build.gradle layout not recognized");
  }
  return withBuildType;
}

module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    config.modResults.contents = applySigning(config.modResults.contents);
    return config;
  });
};
