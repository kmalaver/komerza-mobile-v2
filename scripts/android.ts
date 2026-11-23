// Android build helper. Run with Node (type stripping), no extra deps.
//
//   node scripts/android.ts run development [--clean]
//   node scripts/android.ts build <staging|production> [--aab] [--all-abis]
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const VARIANTS = ["development", "staging", "production"];
const SIGNING_PROPS = [
  "KOMERZA_UPLOAD_STORE_FILE",
  "KOMERZA_UPLOAD_KEY_ALIAS",
  "KOMERZA_UPLOAD_STORE_PASSWORD",
  "KOMERZA_UPLOAD_KEY_PASSWORD",
];

const root = join(import.meta.dirname, "..");
const androidDir = join(root, "android");
const variantMarker = join(androidDir, ".variant");

const [command, variant, ...rest] = process.argv.slice(2);
const flags = new Set(rest);

function fail(message: string): never {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function sh(cmd: string, args: string[], cwd = root) {
  console.log(`\n$ ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, {
    cwd,
    stdio: "inherit",
    env: { ...process.env, APP_VARIANT: variant },
  });
}

function prebuild() {
  sh("npx", ["expo", "prebuild", "--clean", "--platform", "android", "--no-install"]);
  writeFileSync(variantMarker, variant);
}

function readGradleProps(): Record<string, string> {
  const file = join(process.env.GRADLE_USER_HOME ?? join(homedir(), ".gradle"), "gradle.properties");
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const i = line.indexOf("=");
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
      }),
  );
}

function checkSigning() {
  const props = readGradleProps();
  const missing = SIGNING_PROPS.filter((p) => !props[p]);
  if (missing.length === 0) {
    if (!existsSync(props.KOMERZA_UPLOAD_STORE_FILE)) {
      fail(`Keystore not found: ${props.KOMERZA_UPLOAD_STORE_FILE} (use an absolute path)`);
    }
    return;
  }
  if (variant === "production") {
    fail(
      `Production builds need an upload key. Missing in ~/.gradle/gradle.properties: ${missing.join(", ")}\n` +
        "  Run `pnpm keystore:create` to set one up.",
    );
  }
  console.warn("\n⚠ No upload key configured, signing with the debug key.");
}

function versionInfo() {
  const config = JSON.parse(
    execFileSync("npx", ["expo", "config", "--type", "public", "--json"], {
      cwd: root,
      env: { ...process.env, APP_VARIANT: variant },
      encoding: "utf8",
    }),
  );
  return { version: config.version as string, versionCode: config.android.versionCode as number };
}

function run() {
  if (variant !== "development") fail("`run` only supports the development variant");
  const current = existsSync(variantMarker) ? readFileSync(variantMarker, "utf8") : null;
  if (flags.has("--clean") || current !== variant) prebuild();
  sh("npx", ["expo", "run:android"]);
}

function build() {
  if (variant !== "staging" && variant !== "production") {
    fail("`build` supports staging and production");
  }
  const aab = flags.has("--aab");
  const allAbis = flags.has("--all-abis");

  checkSigning();
  prebuild();

  const gradleArgs = [aab ? "bundleRelease" : "assembleRelease"];
  if (!allAbis) gradleArgs.push("-PreactNativeArchitectures=arm64-v8a");
  sh("./gradlew", gradleArgs, androidDir);

  const { version, versionCode } = versionInfo();
  const output = aab
    ? join(androidDir, "app/build/outputs/bundle/release/app-release.aab")
    : join(androidDir, "app/build/outputs/apk/release/app-release.apk");
  const name = `komerza-${variant}-v${version}-${versionCode}${allAbis ? "" : "-arm64"}.${aab ? "aab" : "apk"}`;

  mkdirSync(join(root, "dist"), { recursive: true });
  copyFileSync(output, join(root, "dist", name));
  console.log(`\n✔ dist/${name}\n`);
}

if (!VARIANTS.includes(variant)) {
  fail(`Usage: node scripts/android.ts <run|build> <${VARIANTS.join("|")}> [--aab] [--all-abis] [--clean]`);
}

if (command === "run") run();
else if (command === "build") build();
else fail(`Unknown command "${command}". Use run or build.`);
