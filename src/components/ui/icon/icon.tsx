import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";

import { theme, type IconColor, type IconSize } from "@/shared/theme";

import { icons, type IconName } from "./icons.generated";

export type IconProps = {
  name: IconName;
  /** A token from `theme.sizes.icon`, or a number for one-off sizes. */
  size?: IconSize | number;
  /** A semantic icon color, or a raw color when it must follow a parent (e.g. a button's text). */
  color?: IconColor | ColorValue;
  accessibilityLabel?: string;
};

/**
 * Material Symbols icon from the Figma library (see scripts/icons.ts).
 * Decorative by default: pass `accessibilityLabel` when the icon carries meaning on its own.
 */
export function Icon({ name, size = "md", color = "default", accessibilityLabel }: IconProps) {
  const { viewBox, paths } = icons[name];
  const px = typeof size === "number" ? size : theme.sizes.icon[size];
  const fill = isIconColor(color) ? theme.colors.icon[color] : color;

  return (
    <Svg
      width={px}
      height={px}
      viewBox={viewBox}
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      role={accessibilityLabel !== undefined ? "img" : undefined}
    >
      {paths.map((path) => (
        <Path
          key={path.d}
          d={path.d}
          fill={fill}
          fillRule={"evenOdd" in path ? "evenodd" : undefined}
        />
      ))}
    </Svg>
  );
}

function isIconColor(color: IconProps["color"]): color is IconColor {
  return typeof color === "string" && color in theme.colors.icon;
}
