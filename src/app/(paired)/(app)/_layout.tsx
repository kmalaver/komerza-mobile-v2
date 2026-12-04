import { Stack } from "expo-router";

import { AppHeader } from "@/components/navigation";
import { ToastHost } from "@/components/ui/toast";
import { LocationBlockedDialog } from "@/features/geolocation/location-blocked-dialog";
import { useGeoPolicyRefresh } from "@/features/geolocation/use-operation-location";
// identity verification
import { IdentityGate } from "@/features/identity/identity-gate";
import { useIdentityPolicyRefresh } from "@/features/identity/identity-policy";
import { LockOverlay } from "@/features/lock/lock-overlay";
import { PushPermissionRequest } from "@/features/notifications/push-starter";
import { useT } from "@/shared/i18n";

const SCREEN_OPTIONS = {
  header: AppHeader,
} as const;

/**
 * The tabs sit below any screen opened straight from outside (a deep link,
 * or `withAnchor` navigation like a tapped notification after unlock), so
 * back returns to them instead of leaving the app.
 */
export const unstable_settings = {
  anchor: "(tabs)",
};

/**
 * Tabs plus every screen pushed on top of them, the toasts, the location
 * dialog, the identity verification gate, and the lock overlay (only here: /unlock is already a lock).
 */
export default function AppLayout() {
  const { titles } = useT().nav;
  useGeoPolicyRefresh();
  useIdentityPolicyRefresh(); // identity verification

  return (
    <>
      <Stack screenOptions={SCREEN_OPTIONS}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sales/select-customer" options={{ title: titles.selectCustomer }} />
        <Stack.Screen name="sales/new" options={{ title: titles.newSale }} />
        <Stack.Screen name="sales/[id]/index" options={{ title: titles.sale }} />
        <Stack.Screen name="sales/[id]/edit" options={{ title: titles.editSale }} />
        <Stack.Screen name="collections/pay" options={{ title: titles.payLoan }} />
        <Stack.Screen name="collections/unpay" options={{ title: titles.unpayLoan }} />
        <Stack.Screen name="customers/new" options={{ title: titles.newCustomer }} />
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
        <Stack.Screen name="customers/[id]/references/new" options={{ title: titles.newReference }} />
        <Stack.Screen name="customers/[id]/references/[referenceId]" options={{ title: titles.editReference }} />
        {/* The screen sets its title from the category. */}
        <Stack.Screen name="operations/new" />
        <Stack.Screen
          name="operations/[id]/index"
          options={{ title: titles.movement }}
        />
        <Stack.Screen
          name="operations/[id]/edit"
          options={{ title: titles.editMovement }}
        />
        <Stack.Screen name="approvals" options={{ title: titles.approvals }} />
        <Stack.Screen name="cash/close" options={{ title: titles.closeCash }} />
        <Stack.Screen
          name="settings/profile"
          options={{ title: titles.profile }}
        />
        <Stack.Screen
          name="settings/change-pin"
          options={{ title: titles.changePin }}
        />
        <Stack.Screen
          name="settings/preferences"
          options={{ title: titles.preferences }}
        />
        <Stack.Screen name="settings/help" options={{ title: titles.help }} />
        <Stack.Screen name="settings/about" options={{ title: titles.about }} />
        <Stack.Screen name="settings/sync/index" options={{ title: titles.sync }} />
        <Stack.Screen name="settings/sync/photos" options={{ title: titles.syncPhotos }} />
        <Stack.Screen name="settings/sync/issues" options={{ title: titles.syncIssues }} />
        <Stack.Screen name="notifications" options={{ title: titles.notifications }} />
      </Stack>
      <ToastHost />
      <LocationBlockedDialog />
      {/* identity verification */}
      <IdentityGate />
      <LockOverlay />
      <PushPermissionRequest />
    </>
  );
}
