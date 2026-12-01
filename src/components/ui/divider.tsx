import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

/** Hairline separator between rows. */
export function Divider({ inset = false }: { inset?: boolean }) {
  return <View style={[styles.line, inset && styles.inset]} />;
}

const styles = themed((theme) =>
  StyleSheet.create({
    line: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.default,
    },
    inset: {
      marginHorizontal: theme.spacing.md,
    },
  }),
);
