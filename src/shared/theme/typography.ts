import type { TextStyle } from "react-native";

/** System font (SF Pro / Roboto): weights only, no custom family. */
export const fontWeight = {
  light: "300",
  regular: "400",
  semibold: "600",
  bold: "700",
} as const satisfies Record<string, TextStyle["fontWeight"]>;

export type FontWeight = keyof typeof fontWeight;

/** Type scale from Figma (h2, h3, Label, Body large/medium/small/xsmall). */
export const textVariants = {
  h2: { fontSize: 32, lineHeight: 40 },
  h3: { fontSize: 24, lineHeight: 30 },
  label: { fontSize: 18, lineHeight: 24 },
  bodyLarge: { fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontSize: 14, lineHeight: 18 },
  bodySmall: { fontSize: 12, lineHeight: 16 },
  bodyXSmall: { fontSize: 10, lineHeight: 14 },
} as const satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;

export const typography = { fontWeight, variants: textVariants } as const;
