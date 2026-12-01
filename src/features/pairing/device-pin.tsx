import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { toDisplayCode } from "./device-code";
import { useDeviceCode } from "./pairing.queries";

/** Width of the small box on the login (Figma). */
const MD_WIDTH = 232;

/**
 * Outlined "PIN del dispositivo" box. `lg` on the pairing screen (the PIN is
 * the point of it), `md` on the login, where it's there for support calls.
 */
export function DevicePin({ size }: { size: "lg" | "md" }) {
  const t = useT();
  const { data: code } = useDeviceCode();

  return (
    <View style={[styles.box, size === "md" && styles.boxMd]}>
      <Text align="center">{t.access.devicePin}</Text>
      {code ? (
        // Read aloud and typed in the web app: selectable for support chats.
        <Text variant={size === "lg" ? "h2" : "label"} weight="bold" color="default" align="center" selectable>
          {toDisplayCode(code)}
        </Text>
      ) : (
        <ActivityIndicator color={theme.colors.icon.muted} />
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    box: {
      alignSelf: "stretch",
      alignItems: "center",
      padding: theme.spacing.sm,
      borderWidth: theme.sizes.border.thin,
      borderColor: theme.colors.border.contrast,
      borderRadius: theme.radius.sm,
    },
    boxMd: {
      alignSelf: "center",
      width: MD_WIDTH,
    },
  }),
);
