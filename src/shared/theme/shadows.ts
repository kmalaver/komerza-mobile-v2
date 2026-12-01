import { palette } from "./palette";

/** Figma "Shadow/*" effects as RN `boxShadow` values. */
export const shadows = {
  none: "none",
  /** Cards, tiles. */
  elevation1: `0 2px 8px 0 ${palette.gray[800]}14`,
  /** Dialogs, floating menus. */
  elevation4: `0 16px 48px 0 ${palette.gray[800]}3d`,
  /** Thin glass surfaces (header buttons). */
  glass: `0 1px 8px 0 ${palette.gray[950]}0a`,
} as const;
