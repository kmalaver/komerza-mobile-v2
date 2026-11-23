// Creates the Android upload key used to sign staging and production builds.
//
//   node scripts/create-keystore.ts
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(homedir(), ".android-keys");
const keystore = join(dir, "komerza-upload.jks");
const alias = "komerza-upload";

if (existsSync(keystore)) {
  console.error(`\n✖ ${keystore} already exists. Refusing to overwrite it.\n`);
  process.exit(1);
}

mkdirSync(dir, { recursive: true, mode: 0o700 });

// keytool prompts for the passwords and certificate details.
execFileSync(
  "keytool",
  [
    "-genkeypair",
    "-v",
    "-keystore", keystore,
    "-alias", alias,
    "-keyalg", "RSA",
    "-keysize", "2048",
    "-validity", "10000",
  ],
  { stdio: "inherit" },
);

console.log(`
✔ Created ${keystore}

Add these lines to ~/.gradle/gradle.properties (not the project):

KOMERZA_UPLOAD_STORE_FILE=${keystore}
KOMERZA_UPLOAD_KEY_ALIAS=${alias}
KOMERZA_UPLOAD_STORE_PASSWORD=<the keystore password you just entered>
KOMERZA_UPLOAD_KEY_PASSWORD=<the key password, usually the same>

Back up the .jks file and the passwords somewhere safe (e.g. a password manager).
If you lose them you can't publish updates to the same Play Store listing.
`);
