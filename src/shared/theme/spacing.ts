/** Figma "Spacing/*" scale. Figma names in comments. */
export const spacing = {
  none: 0, // none-0
  xs: 4, // xsmall-4
  sm: 8, // small-8
  sm2: 12, // small-12
  md: 16, // medium-16
  lg: 24, // regular-24
  xl: 32, // large-32
  xxl: 48, // xlarge-48
  xxxxl: 80, // 4xl-80
} as const;

/** Figma "Radius/*" scale. */
export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  full: 999,
} as const;
