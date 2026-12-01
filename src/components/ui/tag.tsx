import { Pressable, StyleSheet, View } from "react-native";

import { theme, themed, type IconColor } from "@/shared/theme";

import { Icon, type IconName } from "./icon";
import { Text } from "./text";

export type TagTone = "success" | "neutral" | "warning" | "info" | "error";

export type TagProps = {
  label: string;
  tone?: TagTone;
  icon?: IconName;
  /** Shows a close button, e.g. to remove a filter. */
  onRemove?: () => void;
  removeLabel?: string;
};

const ICON_COLOR: Record<TagTone, IconColor> = {
  success: "success",
  neutral: "default",
  warning: "warning",
  info: "info",
  error: "error",
};

/** Small status pill from the Figma "status-tag" component ("Pendiente", "Pre-venta", ...). */
export function Tag({ label, tone = "neutral", icon, onRemove, removeLabel }: TagProps) {
  return (
    <View style={[styles.tag, toneStyles[tone]]}>
      {icon !== undefined && <Icon name={icon} size="xs" color={ICON_COLOR[tone]} />}
      <Text variant="bodySmall" weight="semibold" numberOfLines={1}>
        {label}
      </Text>
      {onRemove !== undefined && (
        <Pressable
          onPress={onRemove}
          hitSlop={theme.sizes.hitSlop}
          role="button"
          accessibilityLabel={removeLabel ?? label}
        >
          <Icon name="close" size="xs" />
        </Pressable>
      )}
    </View>
  );
}

export type CountBadgeProps = {
  count: number;
  /** Shown as "99+" above this. */
  max?: number;
};

/** Round counter, e.g. pending approvals on a shortcut card. */
export function CountBadge({ count, max = 99 }: CountBadgeProps) {
  return (
    <View style={styles.count}>
      <Text variant="bodySmall" weight="semibold" color="default">
        {count > max ? `${max}+` : count}
      </Text>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    tag: {
      height: theme.sizes.tag,
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
    },
    count: {
      minWidth: theme.sizes.tag,
      height: theme.sizes.tag,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.info,
      backgroundColor: theme.colors.state.info,
    },
  }),
);

const toneStyles = themed((theme) =>
  StyleSheet.create({
    success: { backgroundColor: theme.colors.state.successSubtle, borderColor: theme.colors.border.brand },
    neutral: { backgroundColor: theme.colors.surface.subtle, borderColor: theme.colors.border.strong },
    warning: { backgroundColor: theme.colors.state.warningSubtle, borderColor: theme.colors.border.warning },
    info: { backgroundColor: theme.colors.state.infoSubtle, borderColor: theme.colors.border.info },
    error: { backgroundColor: theme.colors.state.errorSubtle, borderColor: theme.colors.border.error },
  }),
);
