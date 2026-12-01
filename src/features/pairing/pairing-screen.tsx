import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/ui/logo";
import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { theme, themed } from "@/shared/theme";

import { toDisplayCode } from "./device-code";
import { useDeviceCode, usePairStatus, useRegisterDevice } from "./pairing.queries";

const LOGO_HEIGHT = 96;

/**
 * Pairing flow. The code comes from the device itself (device-code.ts), so
 * it shows right away, even offline. The device registers it as soon as it's
 * online, then polls until the web app accepts it; the pairing store then
 * gets the token, the root guard moves to (paired), and SyncProvider shows
 * the first download.
 */
export function PairingScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { data: code } = useDeviceCode();
  const registration = useRegisterDevice(code);
  const isRegistered = registration.isSuccess;
  const { isError: isPollError } = usePairStatus(code, isRegistered);

  let status = (
    <Text color="muted" align="center">
      {t.pairing.registering}
    </Text>
  );
  if (!isOnline) {
    status = (
      <Text color="muted" align="center">
        {t.common.errors.requiresConnection}
      </Text>
    );
  } else if (registration.isError) {
    status = (
      <>
        <Text color="error" align="center">
          {t.pairing.registerError}
        </Text>
        <Button label={t.pairing.retry} icon="autorenew" variant="secondary" onPress={() => registration.refetch()} />
      </>
    );
  } else if (isRegistered) {
    status = (
      <View style={styles.row}>
        <ActivityIndicator color={theme.colors.icon.muted} />
        <Text color="muted">{t.pairing.waiting}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Logo variant="vertical" height={LOGO_HEIGHT} />
      <Text variant="h3" align="center">
        {t.pairing.title}
      </Text>
      <Text color="muted" align="center">
        {t.pairing.intro}
      </Text>

      <Card style={styles.card}>
        <Text variant="bodySmall" color="muted">
          {t.pairing.codeLabel}
        </Text>
        {code ? (
          <Text variant="h3" color="default" selectable style={styles.code}>
            {toDisplayCode(code)}
          </Text>
        ) : (
          <ActivityIndicator color={theme.colors.icon.muted} />
        )}
        <Text weight="semibold" style={styles.stretch}>
          {t.pairing.stepsTitle}
        </Text>
        {t.pairing.steps.map((step, i) => (
          <Text key={step} style={styles.stretch}>
            {`${i + 1}. ${step}`}
          </Text>
        ))}
      </Card>

      {status}
      {isPollError && (
        <Text color="error" align="center">
          {t.common.errors.generic}
        </Text>
      )}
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
      backgroundColor: theme.colors.surface.white,
    },
    card: {
      alignSelf: "stretch",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    // Device codes are read aloud and typed elsewhere: spaced out for legibility.
    code: {
      letterSpacing: theme.spacing.xs,
    },
    stretch: {
      alignSelf: "stretch",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
  }),
);
