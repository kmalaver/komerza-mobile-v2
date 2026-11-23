import { Stack } from "expo-router";

/** Tabs plus every screen pushed on top of them. */
export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sales/new" options={{ title: "New sale" }} />
      <Stack.Screen name="sales/[id]" options={{ title: "Sale" }} />
      <Stack.Screen name="presales/[id]" options={{ title: "Presale" }} />
      <Stack.Screen name="customers/[id]/index" options={{ title: "Customer" }} />
      <Stack.Screen name="customers/[id]/edit" options={{ title: "Edit customer" }} />
      <Stack.Screen name="operations/new" options={{ title: "New operation" }} />
      <Stack.Screen name="operations/[id]/edit" options={{ title: "Edit operation" }} />
      <Stack.Screen
        name="cash/close"
        options={{ title: "Close cash", presentation: "formSheet", sheetGrabberVisible: true }}
      />
      <Stack.Screen name="settings/profile" options={{ title: "Profile" }} />
      <Stack.Screen name="settings/change-pin" options={{ title: "Change PIN" }} />
    </Stack>
  );
}
