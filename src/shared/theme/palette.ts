/**
 * Raw colors from the Figma "Komerza" library (Primitive/* and Brand/*).
 * Only `colors.ts` reads this file: components use the semantic colors.
 */
export const palette = {
  white: "#f9fafa",
  /** Plain white, no Figma variable: background of the login frames. */
  pureWhite: "#ffffff",
  transparent: "transparent",

  darkGreen: {
    700: "#00342b",
    800: "#244b4a",
    900: "#133030",
  },
  lightGreen: {
    50: "#d7f0eb",
    100: "#c9ffea",
    500: "#00da9f",
    brand: "#0de5a9",
    600: "#00b283",
    700: "#008e6d",
    800: "#007058",
    teal: "#3c9089",
    mint: "#b0dfd7",
  },
  gray: {
    50: "#eef0ee",
    100: "#e3e5e2",
    200: "#c6cac5",
    400: "#7d857c",
    600: "#636a62",
    800: "#2f322f",
    950: "#222522",
  },
  blue: {
    100: "#dcedfd",
    200: "#c1e1fc",
    300: "#97cff9",
    400: "#65b5f5",
    500: "#4196f0",
    600: "#3a82e6",
    800: "#2351aa",
  },
  yellow: {
    50: "#fff4c6",
    200: "#ffe888",
    400: "#fec62e",
    600: "#f8a108",
    700: "#dc7903",
  },
  /** Only the cash chart legend (Figma raw #6C3FAC, no variable). */
  purple: {
    700: "#6c3fac",
  },
  red: {
    50: "#fee5e6",
    100: "#fdced4",
    400: "#f87486",
    500: "#f0415e",
    600: "#dd2149",
  },
} as const;
