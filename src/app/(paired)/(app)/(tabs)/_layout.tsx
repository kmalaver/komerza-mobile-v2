import { Tabs } from "expo-router";

import { AppTabBar } from "@/components/navigation";
import type { IconName } from "@/components/ui/icon";
import { useT } from "@/shared/i18n";

/** Icon of each tab, by route file name (Figma "app-menu"). */
const TAB_ICONS: Record<string, IconName> = {
  index: "home",
  sales: "business_center",
  collections: "money_bag",
  operations: "local_atm",
  more: "more_horiz",
};

export default function TabsLayout() {
  const { tabs } = useT().nav;

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AppTabBar {...props} icons={TAB_ICONS} />}
    >
      <Tabs.Screen name="index" options={{ title: tabs.home }} />
      <Tabs.Screen name="sales" options={{ title: tabs.sales }} />
      <Tabs.Screen name="collections" options={{ title: tabs.collections }} />
      <Tabs.Screen name="operations" options={{ title: tabs.operations }} />
      <Tabs.Screen name="more" options={{ title: tabs.more }} />
    </Tabs>
  );
}
