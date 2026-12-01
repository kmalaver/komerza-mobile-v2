import { Stack } from "expo-router";

import { AppHeader } from "@/components/navigation";
import { LockOverlay } from "@/features/lock/lock-overlay";
import { useT } from "@/shared/i18n";

const SCREEN_OPTIONS = {
  header: AppHeader,
} as const;

/**
 * Tabs plus every screen pushed on top of them, and the lock overlay (only
 * here: /unlock is already a lock).
 */
export default function AppLayout() {
  const { titles } = useT().nav;

  return (
    <>
      <Stack screenOptions={SCREEN_OPTIONS}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sales/new" options={{ title: titles.newSale }} />
        <Stack.Screen name="sales/[id]" options={{ title: titles.sale }} />
        <Stack.Screen
          name="presales/[id]"
          options={{ title: titles.presale }}
        />
        <Stack.Screen
          name="customers/[id]/index"
          options={{ title: titles.customer }}
        />
        <Stack.Screen
          name="customers/[id]/edit"
          options={{ title: titles.editCustomer }}
        />
        <Stack.Screen
          name="operations/new"
          options={{ title: titles.newOperation }}
        />
        <Stack.Screen
          name="operations/[id]/edit"
          options={{ title: titles.editOperation }}
        />
        <Stack.Screen
          name="cash/close"
          options={{
            title: titles.closeCash,
            presentation: "formSheet",
            sheetGrabberVisible: true,
          }}
        />
        <Stack.Screen
          name="settings/profile"
          options={{ title: titles.profile }}
        />
        <Stack.Screen
          name="settings/change-pin"
          options={{ title: titles.changePin }}
        />
        <Stack.Screen
          name="settings/language"
          options={{ title: titles.language }}
        />
      </Stack>
      <LockOverlay />
    </>
  );
}
