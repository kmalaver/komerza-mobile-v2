import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Avatar } from "./avatar";
import { Tag, type TagProps } from "./tag";
import { Text } from "./text";

export type SellCardHeaderProps = {
  name: string;
  /** Shown after the name, in regular weight: "Juan Martínez - Juancho". */
  alias?: string | null;
  /** e.g. "ID cliente 23456789". */
  subtitle?: string;
  tag?: TagProps;
  /** A second tag stacked under `tag` (Recaudos: the frequency). */
  secondaryTag?: TagProps;
  /** Initials before the name. */
  avatar?: boolean;
  /** Anything else before the name, e.g. an `IconState`. */
  leading?: ReactNode;
};

/** Name, alias, id and status of a loan's customer (the header of Figma "sell-card" and the loan detail's client card). */
export function SellCardHeader({ name, alias, subtitle, tag, secondaryTag, avatar = false, leading }: SellCardHeaderProps) {
  return (
    <View style={styles.header}>
      {leading}
      {avatar && <Avatar name={name} />}
      <View style={styles.headerText}>
        <Text variant="bodyMedium" weight="semibold">
          {name}
          {alias ? <Text variant="bodyMedium">{` - ${alias}`}</Text> : null}
        </Text>
        {subtitle !== undefined && (
          <Text variant="bodySmall" color="muted">
            {subtitle}
          </Text>
        )}
      </View>
      {(tag !== undefined || secondaryTag !== undefined) && (
        <View style={styles.tags}>
          {tag !== undefined && <Tag {...tag} />}
          {secondaryTag !== undefined && <Tag {...secondaryTag} />}
        </View>
      )}
    </View>
  );
}

export type SellCardProps = SellCardHeaderProps & {
  /** `DataRow`s. */
  children: ReactNode;
  /** Buttons under the rows, laid out in a row (e.g. "Editar", "Pagar"). */
  actions?: ReactNode;
  /** Figma's tighter variant (Recaudos): 12px padding instead of 16. */
  compact?: boolean;
  /** Optional so it can sit in `<Link asChild>`, which supplies it. */
  onPress?: () => void;
  accessibilityLabel: string;
};

/** A loan in a list (Figma "sell-card"): customer header, data rows and actions. */
export function SellCard({ children, actions, compact = false, onPress, accessibilityLabel, ...header }: SellCardProps) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.card, compact && styles.compact]}
    >
      <SellCardHeader {...header} />
      <View style={styles.rows}>{children}</View>
      {actions !== undefined && <View style={styles.actions}>{actions}</View>}
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.glass,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    headerText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    tags: {
      alignItems: "flex-end",
      gap: theme.spacing.sm,
    },
    compact: {
      padding: theme.spacing.sm2,
    },
    rows: {
      gap: theme.spacing.sm,
    },
    actions: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
  }),
);
