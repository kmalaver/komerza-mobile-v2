import Svg, { Path } from "react-native-svg";

import { theme } from "@/shared/theme";

import { horizontal, isotype, vertical } from "./logo-paths";

export type LogoProps = {
  /** horizontal: header (K + "Komerza."); vertical: login; isotype: K tile alone. */
  variant?: "horizontal" | "vertical" | "isotype";
  /** `negative` draws the wordmark light, for dark backgrounds. */
  tone?: "default" | "negative";
  /** Rendered height; width follows the logo's aspect ratio. */
  height: number;
};

const ASPECT = {
  horizontal: 369 / 49,
  vertical: 475 / 249,
  isotype: 1,
} as const;

const { brand } = theme.colors;

/** Komerza logo from the Figma library. Announced as "Komerza" by screen readers. */
export function Logo({ variant = "horizontal", tone = "default", height }: LogoProps) {
  const wordmarkColor = tone === "negative" ? brand.white : brand.darkGreen;
  const width = height * ASPECT[variant];
  const a11y = { accessible: true, role: "img", accessibilityLabel: "Komerza" } as const;

  if (variant === "isotype") {
    return (
      <Svg width={width} height={height} viewBox={isotype.viewBox} {...a11y}>
        <Path d={isotype.square} fill={brand.lightGreen} />
        <Path d={isotype.isotype} fill={brand.darkGreen} />
        <Path d={isotype.dot} fill={brand.yellow} />
      </Svg>
    );
  }

  if (variant === "vertical") {
    return (
      <Svg width={width} height={height} viewBox={vertical.viewBox} {...a11y}>
        <Path d={vertical.square} fill={brand.lightGreen} />
        <Path d={vertical.isotype} fill={brand.white} />
        {vertical.wordmark.map((d) => (
          <Path key={d} d={d} fill={wordmarkColor} />
        ))}
        <Path d={vertical.dot} fill={brand.yellow} />
      </Svg>
    );
  }

  return (
    <Svg width={width} height={height} viewBox={horizontal.viewBox} {...a11y}>
      <Path d={horizontal.isotype} fill={brand.lightGreen} />
      {horizontal.wordmark.map((d) => (
        <Path key={d} d={d} fill={wordmarkColor} />
      ))}
      <Path d={horizontal.dot} fill={brand.yellow} />
    </Svg>
  );
}
