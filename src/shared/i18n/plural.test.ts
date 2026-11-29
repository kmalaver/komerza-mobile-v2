import { isOne } from "./plural";

describe("isOne", () => {
  it("uses the singular only for 1 in Spanish and English", () => {
    for (const language of ["es", "en"] as const) {
      expect(isOne(language, 1)).toBe(true);
      expect(isOne(language, 0)).toBe(false);
      expect(isOne(language, 2)).toBe(false);
      expect(isOne(language, 1.5)).toBe(false);
    }
  });

  it("uses the singular for 0 and 1 in Brazilian Portuguese", () => {
    expect(isOne("pt-BR", 0)).toBe(true);
    expect(isOne("pt-BR", 1)).toBe(true);
    expect(isOne("pt-BR", 1.5)).toBe(true);
    expect(isOne("pt-BR", 2)).toBe(false);
  });
});
