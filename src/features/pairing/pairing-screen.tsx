import * as WebBrowser from "expo-web-browser";
import { StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { AccessScreen } from "@/components/access-screen";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { CONTACT_URL, versionLabel } from "@/config/app-info";
import { LanguageButton } from "@/features/settings/language-button";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";
import { themed } from "@/shared/theme";

import { DevicePin } from "./device-pin";
import { getPairAction } from "./pair-action";
import { useDeviceCode, usePairStatus, useRegisterDevice } from "./pairing.queries";

/**
 * Pairing flow. The PIN comes from the device itself (device-code.ts), so it
 * shows right away, even offline. The device registers it as soon as it's
 * online; once the admin accepts it in the web app, "Validar vinculación"
 * checks (never automatically). On acceptance the pairing store gets the
 * token, the root guard moves to (paired), and SyncProvider shows the first
 * download.
 */
export function PairingScreen() {
  const t = useT();
  const isOnline = useIsOnline();
  const { data: code } = useDeviceCode();
  const registration = useRegisterDevice(code);
  const status = usePairStatus(code);
  const action = getPairAction(registration);
  // Only a tap fetches the status, so any result is the last tap's.
  const showsCheck = !status.isFetching;
  let message: { text: string; color: "muted" | "error" } | null = null;
  if (!isOnline) message = { text: t.common.errors.requiresConnection, color: "muted" };
  else if (action === "retryRegister") message = { text: t.pairing.registerError, color: "error" };
  else if (showsCheck && status.isError) message = { text: t.pairing.validateError, color: "error" };
  else if (showsCheck && status.data?.isPaired === false) message = { text: t.pairing.notPairedYet, color: "muted" };

  const button = {
    wait: { label: t.pairing.registering, onPress: undefined },
    retryRegister: {
      label: t.pairing.retryRegister,
      onPress: async () => {
        const result = await registration.refetch();
        if (result.isError) haptics.error();
      },
    },
    validate: {
      label: t.pairing.validate,
      onPress: async () => {
        const result = await status.refetch();
        if (result.isError) haptics.error();
        else if (result.data?.isPaired) haptics.success();
        // Not accepted in the web app yet: nothing wrong, try again later.
        else haptics.warning();
      },
    },
  }[action];

  return (
    <AccessScreen
      topRight={<LanguageButton />}
      footer={
        <>
          <Text variant="bodySmall" color="disabled" align="center">
            {`${t.pairing.interested} `}
            <Text
              variant="bodySmall"
              weight="semibold"
              color="disabled"
              role="link"
              onPress={() => WebBrowser.openBrowserAsync(CONTACT_URL)}
              style={styles.link}
            >
              {t.pairing.contact}
            </Text>
          </Text>
          <Text variant="bodySmall" color="disabled">
            {versionLabel}
          </Text>
        </>
      }
    >
      <Text variant="bodyLarge" weight="semibold" color="disabled" align="center">
        {t.pairing.hint}
      </Text>
      <DevicePin size="lg" />
      <View style={styles.action}>
        <Button
          label={button.label}
          variant="tertiary"
          fullWidth
          onPress={button.onPress}
          loading={status.isFetching || (action === "retryRegister" && registration.isFetching)}
          disabled={!isOnline || action === "wait"}
        />
        {message !== null && (
          <Text color={message.color} align="center" role="alert">
            {message.text}
          </Text>
        )}
      </View>
    </AccessScreen>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    action: {
      gap: theme.spacing.sm2,
      paddingVertical: theme.spacing.md,
    },
    link: {
      textDecorationLine: "underline",
    },
  }),
);
