import { ActivityIndicator, Button, StyleSheet, Text } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { usePairStatus, useRequestPairing } from "@/features/pairing/pairing.queries";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

/**
 * Device pairing: an online-only action the user waits on. The device gets a
 * code, the user types it in the web app, and the device polls until it's
 * accepted; the pairing store then gets the token and the guard moves on.
 */
export default function SyncScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { mutate: requestPairing, data, isPending, isError } = useRequestPairing();
  const code = data?.code;
  const { isError: isPollError } = usePairStatus(code);

  return (
    <PlaceholderScreen title={t.pairing.title}>
      {code ? (
        <>
          <Text style={styles.hint}>{t.pairing.instructions}</Text>
          <Text style={styles.code} selectable>
            {code}
          </Text>
          <ActivityIndicator />
          <Text style={styles.hint}>{t.pairing.waiting}</Text>
          <Button
            title={t.pairing.newCode}
            disabled={!isOnline || isPending}
            onPress={() => requestPairing()}
          />
        </>
      ) : (
        <Button
          title={t.pairing.getCode}
          disabled={!isOnline || isPending}
          onPress={() => requestPairing()}
        />
      )}
      {!isOnline && <Text style={styles.hint}>{t.common.errors.requiresConnection}</Text>}
      {(isError || isPollError) && <Text style={styles.error}>{t.common.errors.generic}</Text>}
    </PlaceholderScreen>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    code: {
      fontSize: 32,
      fontWeight: "700",
      letterSpacing: 4,
      color: theme.color.foreground,
    },
    hint: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.muted,
    },
    error: {
      fontSize: 13,
      color: theme.color.danger,
    },
  }),
);
