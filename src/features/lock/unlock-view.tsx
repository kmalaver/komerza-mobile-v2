import { useState } from "react";
import { Pressable, RefreshControl } from "react-native";

import { AccessScreen } from "@/components/access-screen";
import { Text } from "@/components/ui/text";
import { versionLabel } from "@/config/app-info";
import { useCurrentCash } from "@/features/cash/cash.queries";
import { DevicePin } from "@/features/pairing/device-pin";
import { usePairing } from "@/features/pairing/pairing-store";
import { UnitDetailsCard } from "@/features/unit/unit-details-card";
import { useUnit } from "@/features/unit/unit.queries";
import { useT } from "@/shared/i18n";
import { theme } from "@/shared/theme";

import { UnlockForm } from "./unlock-form";

/**
 * The login (Figma "login"): unit details, password, device PIN. Rendered by
 * the unlock route (cold start) and by LockOverlay (back from background);
 * each decides what happens after a correct password.
 */
export function UnlockView({ onSuccess }: { onSuccess: () => void }) {
  const t = useT();
  const unpair = usePairing((s) => s.unpair);
  const { refetch: refetchUnit } = useUnit();
  const { refetch: refetchCash } = useCurrentCash();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Local data is already live; this is for the user who wants to see it re-read.
  const refresh = async () => {
    setIsRefreshing(true);
    await Promise.all([refetchUnit(), refetchCash()]);
    setIsRefreshing(false);
  };

  return (
    <AccessScreen
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={theme.colors.icon.muted} />
      }
      footer={
        <>
          <Text variant="bodySmall" color="disabled">
            {versionLabel}
          </Text>
          {__DEV__ && (
            <Pressable onPress={unpair} role="button">
              <Text variant="bodySmall" color="error">
                {t.access.unpair}
              </Text>
            </Pressable>
          )}
        </>
      }
    >
      <UnitDetailsCard />
      <UnlockForm onSuccess={onSuccess} />
      <DevicePin size="md" />
    </AccessScreen>
  );
}
