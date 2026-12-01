import { SplashScreenController } from "@/components/splash-screen-controller";
import { ConfirmDialog } from "@/components/ui/dialog";
import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import { queryClient } from "@/shared/query-client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { KeyboardProvider } from "react-native-keyboard-controller";

/** Any route that throws while rendering shows a retry screen instead of a white screen. */
export { ErrorScreen as ErrorBoundary } from "@/components/error-screen";

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <KeyboardProvider>
        <SplashScreenController />
        <RootNavigator />
        <ConfirmDialog />
      </KeyboardProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const isPaired = usePairing(selectIsPaired);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!isPaired} redirectTo="/">
        <Stack.Screen name="sync" />
      </Stack.Protected>
      <Stack.Protected guard={isPaired} redirectTo="/sync">
        <Stack.Screen name="(paired)" />
      </Stack.Protected>
    </Stack>
  );
}
