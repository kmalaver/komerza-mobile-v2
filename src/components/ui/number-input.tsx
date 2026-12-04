import { useState } from "react";

import { decimalSeparator } from "@/shared/i18n/format";

import { Input, type InputProps } from "./input";

export type NumberInputProps = Omit<
  InputProps,
  "value" | "defaultValue" | "onChangeText" | "keyboardType" | "inputMode"
> & {
  /** `undefined` when empty, so a required check can tell "nothing" from 0. */
  value: number | undefined;
  onChangeValue: (value: number | undefined) => void;
  /** Max decimal places. 0 (default) allows whole numbers only. */
  decimals?: number;
  allowNegative?: boolean;
};

/**
 * Numeric text input that works with numbers, not strings. Filters what can
 * be typed, picks the right keyboard, and reports the parsed value.
 *
 * Keeps the text being typed locally: a number can't hold "12," or "-", so
 * round-tripping through `value` on every keystroke would eat them.
 */
export function NumberInput({
  value,
  onChangeValue,
  decimals = 0,
  allowNegative = false,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState(() => formatNumber(value));
  const [lastValue, setLastValue] = useState(value);

  // Value changed from outside (reset, server data): show it. Adjusting
  // state during render rather than in an effect, per the React docs.
  if (value !== lastValue) {
    setLastValue(value);
    if (parseNumber(text) !== value) setText(formatNumber(value));
  }

  const onChangeText = (raw: string) => {
    const next = sanitize(raw, decimals, allowNegative);
    const parsed = parseNumber(next);
    setText(next);
    setLastValue(parsed);
    onChangeValue(parsed);
  };

  return (
    <Input
      {...props}
      value={text}
      onChangeText={onChangeText}
      keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
    />
  );
}

/**
 * Keeps digits, an optional leading "-", and one separator with at most
 * `decimals` digits after it. Both "." and "," are accepted while typing,
 * since keyboards differ by device locale; the text shows the money locale's.
 */
function sanitize(raw: string, decimals: number, allowNegative: boolean): string {
  const sign = allowNegative && raw.trimStart().startsWith("-") ? "-" : "";
  const [whole = "", ...fractionParts] = raw.replace(/[^\d.,]/g, "").split(/[.,]/);
  const fraction = fractionParts.join("");

  // Whole numbers only: drop separators (e.g. a pasted "1.500" becomes 1500).
  if (decimals === 0 || fractionParts.length === 0) return sign + whole + fraction;
  return sign + whole + decimalSeparator() + fraction.slice(0, decimals);
}

function parseNumber(text: string): number | undefined {
  const normalized = text.replace(decimalSeparator(), ".");
  if (!/\d/.test(normalized)) return undefined;
  const parsed = Number(normalized.endsWith(".") ? normalized.slice(0, -1) : normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** To 2 decimals: a computed value (e.g. 0.1 + 0.2 = 0.30000000000000004) carries float noise. */
function formatNumber(value: number | undefined): string {
  if (value === undefined) return "";
  return String(Math.round(value * 100) / 100).replace(".", decimalSeparator());
}
