import type { NativeStackHeaderProps } from "expo-router/native-stack";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

/**
 * Header of pushed screens (Figma "app/secondary-page-header"): back chevron,
 * centered title, optional right action from `options.headerRight`.
 * Use as the Stack's `header` option.
 */
export function AppHeader({ navigation, options, route, back }: NativeStackHeaderProps) {
  const t = useT();
  const { top } = useSafeAreaInsets();
  const title = typeof options.headerTitle === "string" ? options.headerTitle : (options.title ?? route.name);
  // Sheets (formSheet/modal) are below the status bar already.
  const isSheet = options.presentation === "formSheet" || options.presentation === "modal";
  const right = options.headerRight?.({ canGoBack: back !== undefined, tintColor: theme.colors.icon.default });

  return (
    <View style={[styles.header, { paddingTop: (isSheet ? 0 : top) + theme.spacing.md }]}>
      <View style={styles.side}>
        {back !== undefined && (
          <Pressable
            onPress={navigation.goBack}
            hitSlop={theme.sizes.hitSlop}
            role="button"
            accessibilityLabel={t.common.actions.back}
          >
            <Icon name="chevron_backward" size="lg" />
          </Pressable>
        )}
      </View>
      <Text variant="label" weight="semibold" align="center" numberOfLines={1} role="heading" style={styles.title}>
        {title}
      </Text>
      <View style={styles.side}>{right}</View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.md,
      backgroundColor: theme.colors.surface.default,
    },
    side: {
      width: theme.sizes.icon.lg,
      height: theme.sizes.icon.lg,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
    },
  }),
);
