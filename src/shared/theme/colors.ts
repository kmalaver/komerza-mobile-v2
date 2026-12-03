import { palette } from "./palette";

/**
 * Semantic colors, named like the Figma variables (Text/*, Surface/*, ...).
 * Pick by role, never by hue: `colors.text.muted`, not `palette.gray[600]`.
 */
export const colors = {
  brand: {
    darkGreen: palette.darkGreen[900],
    lightGreen: palette.lightGreen.brand,
    blue: palette.blue[600],
    yellow: palette.yellow[400],
    white: palette.white,
  },
  text: {
    default: palette.gray[950],
    headings: palette.darkGreen[700],
    muted: palette.gray[600],
    disabled: palette.gray[400],
    inverse: palette.white,
    success: palette.lightGreen[800],
    error: palette.red[600],
    info: palette.blue[600],
  },
  surface: {
    /** Cards, sheets, fields. */
    white: palette.white,
    /** Screen background. */
    default: palette.gray[50],
    /** Background of the entry screens (pairing, login), so white cards on it still read. */
    page: palette.pureWhite,
    subtle: palette.gray[100],
    strong: palette.gray[200],
    disabled: palette.gray[200],
    /** Dark green: tab bar, dark headers. */
    inverse: palette.darkGreen[900],
    blue: palette.blue[100],
    success: palette.lightGreen[100],
    /** Gray pill with white text (Home's unit tag, Figma Primitive/gray/400). */
    muted: palette.gray[400],
    /** Toasts and tooltips. */
    darkGray: `${palette.gray[800]}f5`,
    /** Translucent fill over content (Figma "glass thin"). */
    glass: `${palette.white}80`,
    /** Dims the screen behind dialogs. */
    scrim: `${palette.gray[950]}66`,
    /** Behind full-screen photos. */
    media: palette.gray[950],
  },
  border: {
    default: palette.gray[100],
    contrast: palette.gray[200],
    strong: palette.gray[400],
    inverse: palette.darkGreen[800],
    /** Focus ring of fields (3px). */
    focus: palette.blue[300],
    info: palette.blue[400],
    blue: palette.blue[500],
    brand: palette.lightGreen.brand,
    brandStrong: palette.lightGreen[500],
    success: palette.lightGreen.teal,
    warning: palette.yellow[400],
    error: palette.red[400],
  },
  icon: {
    default: palette.gray[950],
    contrast: palette.darkGreen[700],
    muted: palette.gray[600],
    active: palette.lightGreen.brand,
    inverse: palette.white,
    disabled: palette.gray[400],
    info: palette.blue[600],
    success: palette.lightGreen[700],
    warning: palette.yellow[600],
    error: palette.red[500],
  },
  state: {
    active: palette.lightGreen.brand,
    brandPress: palette.lightGreen[600],
    bluePress: palette.blue[800],
    yellowPress: palette.yellow[700],
    hover: palette.gray[100],
    press: palette.gray[200],
    inversePress: palette.darkGreen[800],
    success: palette.lightGreen.mint,
    warning: palette.yellow[200],
    warningSubtle: palette.yellow[50],
    successSubtle: palette.lightGreen[50],
    error: palette.red[100],
    errorSubtle: palette.red[50],
    info: palette.blue[200],
    infoSubtle: palette.blue[100],
  },
  /** Series of the cash card's legend and donut (Figma "Grafica"). */
  chart: {
    currentCash: palette.yellow[400],
    initialCash: palette.purple[700],
    collected: palette.blue[400],
    expected: palette.blue[600],
    track: palette.gray[100],
  },
  transparent: palette.transparent,
} as const;

export type TextColor = keyof typeof colors.text;
export type IconColor = keyof typeof colors.icon;
