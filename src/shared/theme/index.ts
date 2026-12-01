import { colors } from "./colors";
import { shadows } from "./shadows";
import { sizes } from "./sizes";
import { radius, spacing } from "./spacing";
import { typography } from "./typography";

/** Opacity of disabled controls (Figma "disabled" state). */
const opacity = { disabled: 0.4 } as const;

export const theme = { colors, typography, spacing, radius, shadows, sizes, opacity } as const;

export type Theme = typeof theme;

/** Builds a stylesheet from the theme: `const styles = themed((t) => StyleSheet.create({...}))`. */
export function themed<T>(styles: (theme: Theme) => T): T {
  return styles(theme);
}

export type { IconColor, TextColor } from "./colors";
export type { IconSize } from "./sizes";
export type { FontWeight, TextVariant } from "./typography";
