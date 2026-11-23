import { SplashScreenController } from "@/components/splash-screen-controller";
import { selectIsPaired, usePairing } from "@/features/pairing/pairing-store";
import { queryClient } from "@/shared/query-client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SplashScreenController />
      <RootNavigator />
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
