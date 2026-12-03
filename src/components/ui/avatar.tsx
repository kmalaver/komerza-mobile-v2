import { StyleSheet, View } from "react-native";

import { themed } from "@/shared/theme";

import { Text } from "./text";

export type AvatarProps = {
  /** Full name; the avatar shows its initials and announces it. */
  name: string;
  size?: "sm" | "md" | "lg";
};

/** Initials in a mint circle (Figma "avatar"). */
export function Avatar({ name, size = "sm" }: AvatarProps) {
  return (
    <View style={[styles.avatar, sizeStyles[size]]} accessible role="img" accessibilityLabel={name}>
      <Text variant={size === "lg" ? "h3" : "bodySmall"} color="default">
        {initials(name)}
      </Text>
    </View>
  );
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "").slice(0, 2);
  return letters.toUpperCase();
}

const styles = themed((theme) =>
  StyleSheet.create({
    avatar: {
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.full,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.brandStrong,
      backgroundColor: theme.colors.surface.success,
    },
  }),
);

const sizeStyles = themed((theme) =>
  StyleSheet.create({
    sm: { width: theme.sizes.avatar.sm, height: theme.sizes.avatar.sm },
    md: { width: theme.sizes.avatar.md, height: theme.sizes.avatar.md },
    lg: { width: theme.sizes.avatar.lg, height: theme.sizes.avatar.lg },
  }),
);
