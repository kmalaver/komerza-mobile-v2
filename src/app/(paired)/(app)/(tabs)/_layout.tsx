import { Tabs, useIsFocused } from "expo-router";
import { NavigationBar } from "expo-navigation-bar";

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
  // Android: the tab bar paints the dark green under the transparent
  // navigation bar, so its buttons go light. Only while the tabs show:
  // pushed screens and the login are light, and keep the default dark buttons.
  const isFocused = useIsFocused();

  return (
    <>
      {isFocused && <NavigationBar style="light" />}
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
    </>
  );
}
