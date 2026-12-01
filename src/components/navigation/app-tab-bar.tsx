import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { Icon, type IconName } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { theme, themed } from "@/shared/theme";

export type AppTabBarProps = BottomTabBarProps & {
  /** Icon of each tab, by route name. */
  icons: Record<string, IconName>;
};

/**
 * Tab bar from the Figma "app-menu" component: dark green bar, the active tab
 * on a mint tile. Pass as `tabBar` to expo-router's `Tabs`.
 */
export function AppTabBar({ state, descriptors, emitter, navigateToTab, insets, icons }: AppTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + theme.spacing.md }]} role="tablist">
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);

        const onPress = () => {
          const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            Haptics.selectionAsync();
            navigateToTab(route.key);
          }
        };

        return (
          <TabItem
            key={route.key}
            label={label}
            icon={icons[route.name] ?? "more_horiz"}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
            accessibilityLabel={options.tabBarAccessibilityLabel}
          />
        );
      })}
    </View>
  );
}

const DURATION_MS = 180;

function TabItem({
  label,
  icon,
  isFocused,
  onPress,
  onLongPress,
  accessibilityLabel,
}: {
  label: string;
  icon: IconName;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel?: string;
}) {
  const progress = useSharedValue(isFocused ? 1 : 0);

  // Syncs the UI-thread animation with the navigation state.
  useEffect(() => {
    progress.value = withTiming(isFocused ? 1 : 0, { duration: DURATION_MS });
  }, [isFocused, progress]);

  const tileStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [TILE_IDLE, TILE_ACTIVE]),
  }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      role="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={styles.item}
    >
      <Animated.View style={[styles.tile, tileStyle]}>
        <Icon name={icon} size="sm" color={isFocused ? "contrast" : "active"} />
        <Text
          variant="bodyXSmall"
          weight="semibold"
          color={isFocused ? "headings" : "inverse"}
          numberOfLines={1}
          align="center"
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const TILE_IDLE = `${theme.colors.state.active}00`;
const TILE_ACTIVE = theme.colors.state.active;

const styles = themed((theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      gap: theme.spacing.xs,
      paddingTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.surface.inverse,
    },
    item: {
      flex: 1,
    },
    tile: {
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.sm,
    },
  }),
);
