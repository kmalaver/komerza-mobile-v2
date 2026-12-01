import { ActivityIndicator, Button, StyleSheet, Text, View } from "react-native";

import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { toDisplayCode } from "./device-code";
import { useDeviceCode, usePairStatus, useRegisterDevice } from "./pairing.queries";

/**
 * Pairing flow. The code comes from the device itself (device-code.ts), so
 * it shows right away, even offline. The device registers it as soon as it's
 * online, then polls until the web app accepts it; the pairing store then
 * gets the token, the root guard moves to (paired), and SyncProvider shows
 * the first download. Simple styles for now.
 */
export function PairingScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { data: code } = useDeviceCode();
  const registration = useRegisterDevice(code);
  const isRegistered = registration.isSuccess;
  const { isError: isPollError } = usePairStatus(code, isRegistered);

  let status = <Text style={styles.hint}>{t.pairing.registering}</Text>;
  if (!isOnline) {
    status = <Text style={styles.hint}>{t.common.errors.requiresConnection}</Text>;
  } else if (registration.isError) {
    status = (
      <>
        <Text style={styles.error}>{t.pairing.registerError}</Text>
        <Button title={t.pairing.retry} onPress={() => registration.refetch()} />
      </>
    );
  } else if (isRegistered) {
    status = (
      <View style={styles.row}>
        <ActivityIndicator />
        <Text style={styles.hint}>{t.pairing.waiting}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.pairing.title}</Text>
      <Text style={styles.hint}>{t.pairing.intro}</Text>

      <View style={styles.card}>
        <Text style={styles.label}>{t.pairing.codeLabel}</Text>
        {code ? (
          <Text style={styles.code} selectable>
            {toDisplayCode(code)}
          </Text>
        ) : (
          <ActivityIndicator />
        )}
        <Text style={styles.stepsTitle}>{t.pairing.stepsTitle}</Text>
        {t.pairing.steps.map((step, i) => (
          <Text key={step} style={styles.step}>
            {`${i + 1}. ${step}`}
          </Text>
        ))}
      </View>

      {status}
      {isPollError && <Text style={styles.error}>{t.common.errors.generic}</Text>}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
      backgroundColor: theme.color.background,
    },
    title: {
      fontSize: 22,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    card: {
      alignSelf: "stretch",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surface,
    },
    label: {
      fontSize: 13,
      color: theme.color.muted,
    },
    code: {
      fontSize: 32,
      fontWeight: "700",
      letterSpacing: 4,
      color: theme.color.foreground,
    },
    stepsTitle: {
      alignSelf: "stretch",
      fontSize: 15,
      fontWeight: "600",
      color: theme.color.foreground,
    },
    step: {
      alignSelf: "stretch",
      fontSize: 15,
      color: theme.color.foreground,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    hint: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.muted,
    },
    error: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.danger,
    },
  }),
);
