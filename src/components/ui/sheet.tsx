import { BottomSheet, RNHostView, type SnapPoint } from "@expo/ui";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { KeyboardController } from "react-native-keyboard-controller";

import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { IconButton } from "./icon-button";
import { Text } from "./text";

export const SHEET_BOTTOM_PADDING = theme.spacing.lg;

const FULL_SNAP_POINTS: SnapPoint[] = ["full"];

export type SheetProps = {
  isPresented: boolean;
  onDismiss: () => void;
  /** Heading of the sheet, usually the field's label. */
  title?: string;
  /** Buttons at the end of the header, e.g. SheetHeaderButton. */
  headerActions?: ReactNode;
  /**
   * Opens at full height and lets `children` fill it (use `flex: 1`).
   * Otherwise the sheet sizes to its content.
   */
  fill?: boolean;
  children: ReactNode;
};

/**
 * Native bottom sheet (SwiftUI sheet / Material 3 ModalBottomSheet) with the
 * app's background and an optional header. Content is React Native views.
 *
 * The content only exists while the sheet is presented, so a closed sheet
 * costs nothing. Before presenting it from a field, await dismissKeyboard().
 */
export function Sheet({
  isPresented,
  onDismiss,
  title,
  headerActions,
  fill = false,
  children,
}: SheetProps) {
  const t = useT();

  return (
    <BottomSheet
      isPresented={isPresented}
      onDismiss={onDismiss}
      contentPadding={0}
      snapPoints={fill ? FULL_SNAP_POINTS : undefined}
      // Otherwise each platform paints its own sheet color, which follows the
      // device's dark mode rather than the app's theme.
      containerColor={theme.colors.surface.white}
    >
      {/* matchContents can't change after mount, hence the key. Full-height
          sheet: fill it. Content-sized sheet: grow with the content. */}
      <RNHostView
        key={fill ? "full" : "fit"}
        matchContents={fill ? false : { vertical: true }}
      >
        <View style={[styles.sheet, fill && styles.sheetFull]}>
          <View style={styles.header}>
            <Text
              variant="label"
              weight="bold"
              role="heading"
              numberOfLines={1}
              style={styles.title}
            >
              {title}
            </Text>
            {headerActions ? (
              <View style={styles.actions}>{headerActions}</View>
            ) : null}
            <IconButton
              icon="close"
              accessibilityLabel={t.common.actions.close}
              onPress={onDismiss}
            />
          </View>
          {children}
        </View>
      </RNHostView>
    </BottomSheet>
  );
}

export function SheetHeaderButton({
  label,
  onPress,
  emphasized = false,
}: {
  label: string;
  onPress: () => void;
  /** The main action (e.g. "Done"). */
  emphasized?: boolean;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={theme.sizes.hitSlop} role="button">
      <Text
        variant="bodyLarge"
        weight={emphasized ? "bold" : "semibold"}
        color="info"
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Taps on a field keep the keyboard up (keyboardShouldPersistTaps). Wait until
 * it's gone before presenting a sheet: hiding it while the sheet animates in
 * makes the keyboard, the sheet and the scroll view behind them all jump at once.
 */
export async function dismissKeyboard() {
  if (KeyboardController.isVisible()) await KeyboardController.dismiss();
}

const styles = themed((theme) =>
  StyleSheet.create({
    sheet: {
      paddingBottom: SHEET_BOTTOM_PADDING,
      // containerColor needs iOS 16.4+; below that at least the content matches.
      backgroundColor: theme.colors.surface.white,
    },
    sheetFull: {
      flex: 1,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: theme.spacing.md,
    },
    title: {
      flex: 1,
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.lg,
    },
  }),
);
