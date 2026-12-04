import { decimalSeparator, formatFileSize, formatMoney, formatNumber } from "./format";
import { setLanguagePreference } from "./i18n-store";
import { DEFAULT_MONEY_COUNTRY, getMoneyCountry, setMoneyCountry } from "./money";

// Node's Intl (full ICU) stands in for Hermes here. These tests pin our own
// rules (symbol, decimals, sign, which locale is used), not ICU's output
// details, which can differ slightly on device.

afterEach(() => {
  setMoneyCountry(null);
  setLanguagePreference("system");
});

describe("formatMoney", () => {
  it("defaults to Colombian pesos", () => {
    expect(getMoneyCountry()).toEqual(DEFAULT_MONEY_COUNTRY);
    expect(formatMoney(18750)).toBe("$ 18.750");
  });

  it("shows decimals only when the amount has them", () => {
    expect(formatMoney(1500)).toBe("$ 1.500");
    expect(formatMoney(1500.5)).toBe("$ 1.500,50");
  });

  it("puts the sign before the symbol", () => {
    expect(formatMoney(-1500)).toBe("-$ 1.500");
  });

  it("follows the unit's country, whatever the app language", () => {
    setLanguagePreference("en");
    setMoneyCountry(31); // Brazil
    expect(formatMoney(18750.5)).toBe("R$ 18.750,50");
  });

  it("rounds zero-decimal currencies", () => {
    setMoneyCountry(44); // Chile, CLP
    expect(formatMoney(1500.6)).toBe("$ 1.501");
  });

  it("falls back to COP for an unknown country", () => {
    setMoneyCountry(99999);
    expect(getMoneyCountry()).toEqual(DEFAULT_MONEY_COUNTRY);
  });
});

describe("formatNumber", () => {
  it("follows the app language", () => {
    setLanguagePreference("en");
    expect(formatNumber(1500.25)).toBe("1,500.25");
    setLanguagePreference("es");
    expect(formatNumber(1500.25)).toBe("1.500,25");
  });
});

describe("decimalSeparator", () => {
  it("is the money locale's", () => {
    expect(decimalSeparator()).toBe(",");
    setMoneyCountry(39); // Canada → es-CO fallback locale
    expect(decimalSeparator()).toBe(",");
  });
});

describe("formatFileSize", () => {
  it("picks the unit and keeps one decimal past bytes", () => {
    setLanguagePreference("es");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1,5 KB");
    expect(formatFileSize(3 * 1024 * 1024)).toBe("3 MB");
    expect(formatFileSize(5 * 1024 ** 4)).toBe("5.120 GB");
  });
});
