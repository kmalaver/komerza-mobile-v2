// Checks the translations against the glossary (docs/i18n/GLOSSARY.md): words
// the client must never see, e.g. "venta" (it's "crédito") or "ruta" (it's
// "unidad"). Missing keys and wrong parameters are already caught by tsc.
//
//   pnpm i18n:check
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../src/shared/i18n/locales/", import.meta.url).pathname;

// TODO: geolocation may say "ruta" (the officer's real route) once it exists;
// allow it in that namespace only, as komerza-mobile did.
const FORBIDDEN: Record<string, RegExp[]> = {
  es: [/\bventas?\b/i, /\bpre-?ventas?\b/i, /\brutas?\b/i, /\bvendedor/i],
  en: [/\bsales?\b/i, /\broutes?\b/i, /\bbiweekly\b/i, /\bpre-?sales?\b/i],
  "pt-BR": [/\bvendas?\b/i, /\brotas?\b/i, /\bpré-?vendas?\b/i],
};

// Text inside "…" and `…` (template parts included); imports, requires and comments are skipped.
const STRING = /"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const SKIP_LINE = /^\s*(import |\/\/|\*|\/\*)|require\(/;

const problems: string[] = [];

for (const [language, patterns] of Object.entries(FORBIDDEN)) {
  const dir = join(ROOT, language);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
    readFileSync(join(dir, file), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (SKIP_LINE.test(line)) return;
        for (const match of line.matchAll(STRING)) {
          const text = match[1] ?? match[2];
          const hit = patterns.find((pattern) => pattern.test(text));
          if (hit) problems.push(`${language}/${file}:${i + 1}: "${text}" matches ${hit}`);
        }
      });
  }
}

if (problems.length > 0) {
  console.error(`\n✖ ${problems.length} glossary problem(s):\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("\nSee docs/i18n/GLOSSARY.md.\n");
  process.exit(1);
}
console.log("✓ Translations follow the glossary.");
