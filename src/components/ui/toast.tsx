import { useEffect } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";

import { theme, themed } from "@/shared/theme";

import { Icon } from "./icon";
import { Text } from "./text";

const VISIBLE_MS = 3000;

type ToastState = { id: number; message: string } | null;

const useToast = create<{ toast: ToastState }>(() => ({ toast: null }));

let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Shows a short confirmation at the top of the screen (Figma "alert-toast"),
 * e.g. after a save. Callable from anywhere; a new one replaces the last.
 */
export function showToast(message: string) {
  clearTimeout(timer);
  useToast.setState({ toast: { id: Date.now(), message } });
  timer = setTimeout(() => useToast.setState({ toast: null }), VISIBLE_MS);
}

/** Renders the current toast. Mount once, above the screens. */
export function ToastHost() {
  const toast = useToast((state) => state.toast);
  const insets = useSafeAreaInsets();

  // Screen readers don't see a view that appears without focus.
  useEffect(() => {
    if (toast) AccessibilityInfo.announceForAccessibility(toast.message);
  }, [toast]);

  if (!toast) return null;
  return (
    <View pointerEvents="none" style={[styles.host, { top: insets.top + theme.spacing.sm }]}>
      <Animated.View key={toast.id} entering={FadeInUp} exiting={FadeOutUp} style={styles.toast} role="alert">
        <View style={styles.check}>
          <Icon name="check" size="sm" color="active" />
        </View>
        <Text variant="bodyMedium" weight="semibold" color="inverse" style={styles.message}>
          {toast.message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    host: {
      position: "absolute",
      left: theme.spacing.md,
      right: theme.spacing.md,
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.darkGray,
      boxShadow: theme.shadows.elevation4,
    },
    check: {
      width: theme.sizes.icon.lg,
      height: theme.sizes.icon.lg,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.xs,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.brand,
    },
    message: {
      flex: 1,
    },
  }),
);
