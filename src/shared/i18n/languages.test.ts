import { normalizeLanguage } from "./languages";

describe("normalizeLanguage", () => {
  it.each([
    ["es-CO", "es"],
    ["es", "es"],
    ["en-GB", "en"],
    ["EN-us", "en"],
    ["pt-BR", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["pt", "pt-BR"],
  ])("maps %s to %s", (tag, language) => {
    expect(normalizeLanguage(tag)).toBe(language);
  });

  it.each([["fr-FR"], ["de"], [""], [null], [undefined]])("returns undefined for %p", (tag) => {
    expect(normalizeLanguage(tag)).toBeUndefined();
  });
});
