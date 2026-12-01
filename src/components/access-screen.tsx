import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View, type RefreshControlProps } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "@/components/ui/logo";
import { themed } from "@/shared/theme";

/** Smaller than Figma's "Logo vertical" (245×128), which crowded the content. */
const LOGO_HEIGHT = 96;
/** Space kept between the focused input and the keyboard. */
const KEYBOARD_BOTTOM_OFFSET = 24;

type Props = {
  children: ReactNode;
  /** Small text at the bottom (version, contact link). */
  footer?: ReactNode;
  /** Control above the logo, aligned right (language button). */
  topRight?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * Layout of the screens before the app (Figma "login"): logo on top, a
 * centered 326-wide column, a footer at the bottom. Shared by pairing,
 * unlock, the lock overlay and the downloads, so the
 * whole entry flow looks like one place.
 */
export function AccessScreen({
  children,
  footer,
  topRight,
  refreshControl,
}: Props) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        <View style={styles.top}>{topRight}</View>
        <View style={styles.logo}>
          <Logo variant="vertical" height={LOGO_HEIGHT} />
        </View>
        <View style={styles.body}>{children}</View>
        {footer !== undefined && <View style={styles.footer}>{footer}</View>}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.page,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.xl,
      paddingBottom: theme.spacing.md,
    },
    top: {
      minHeight: theme.sizes.control.md,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    logo: {
      alignItems: "center",
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.xxl,
    },
    body: {
      flex: 1,
      justifyContent: "center",
      gap: theme.spacing.lg,
    },
    footer: {
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.lg,
    },
  }),
);
