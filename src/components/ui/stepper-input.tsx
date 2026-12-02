import { StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { themed } from "@/shared/theme";

import { IconButton } from "./icon-button";
import { NumberInput, type NumberInputProps } from "./number-input";

export type StepperInputProps = Omit<NumberInputProps, "decimals" | "allowNegative"> & {
  min?: number;
  max?: number;
  decreaseLabel: string;
  increaseLabel: string;
};

/**
 * Whole number with − / + buttons on its sides (Figma "Número de cuotas").
 * The buttons step by one within `min`–`max`; typing is still allowed.
 */
export function StepperInput({
  value,
  onChangeValue,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  decreaseLabel,
  increaseLabel,
  editable,
  ...props
}: StepperInputProps) {
  const disabled = editable === false;
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, (value ?? min) + delta));
    if (next === value) return;
    haptics.selection();
    onChangeValue(next);
  };

  return (
    <View style={styles.row}>
      <IconButton
        icon="remove"
        variant="primary"
        accessibilityLabel={decreaseLabel}
        disabled={disabled || (value ?? min) <= min}
        onPress={() => step(-1)}
      />
      <View style={styles.input}>
        <NumberInput {...props} editable={editable} value={value} onChangeValue={onChangeValue} />
      </View>
      <IconButton
        icon="add"
        variant="primary"
        accessibilityLabel={increaseLabel}
        disabled={disabled || (value ?? min) >= max}
        onPress={() => step(1)}
      />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
    },
    input: {
      flex: 1,
    },
  }),
);
