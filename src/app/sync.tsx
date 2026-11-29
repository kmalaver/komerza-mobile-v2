import { Button, StyleSheet, Text } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { useRegisterDevice } from "@/features/pairing/pairing.queries";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

/**
 * Device pairing: the example of an online-only action the user waits on.
 * Disabled while offline, with the reason, rather than queued.
 *
 * TODO: code input and the real flow (register, then poll the pair status).
 */
export default function SyncScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { mutate: registerDevice, isPending, isError } = useRegisterDevice();

  return (
    <PlaceholderScreen title="Sync device">
      <Button
        title="Mock pair"
        disabled={!isOnline || isPending}
        onPress={() => registerDevice("123456")}
      />
      {!isOnline && <Text style={styles.hint}>{t.common.errors.requiresConnection}</Text>}
      {isError && <Text style={styles.error}>{t.common.errors.generic}</Text>}
    </PlaceholderScreen>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    hint: {
      fontSize: 13,
      color: theme.color.muted,
    },
    error: {
      fontSize: 13,
      color: theme.color.danger,
    },
  }),
);
