import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { MainPageHeader } from "@/components/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CardMenu } from "@/components/ui/card-menu";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { useLock } from "@/features/lock/lock-store";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { useAdvisor } from "./settings.queries";

/**
 * Más tab (Figma "Más"): the advisor's card (legacy), the menu and
 * "Cerrar sesión", which locks the app back to the password (pairing stays).
 */
export function MoreScreen() {
  const t = useT();
  const { titles } = t.nav;
  const text = t.settings.more;
  const lock = useLock((s) => s.lock);
  const advisor = useAdvisor().data;
  // PROF-02: first name and first last name.
  const name = advisor ? `${advisor.firstName} ${advisor.firstLastName}`.trim() : "";

  return (
    <Screen scroll>
      <MainPageHeader title={t.nav.tabs.more} />
      <View style={styles.menu}>
        <Link href="/settings/profile" asChild>
          <ProfileCard name={name} label={text.myProfile} />
        </Link>
        <Link href="/cash/close" asChild>
          <CardMenu icon="point_of_sale" label={titles.closeCash} />
        </Link>
        <Link href="/approvals" asChild>
          <CardMenu icon="check_circle" label={titles.approvals} />
        </Link>
        <Link href="/settings/sync" asChild>
          <CardMenu icon="sync" label={titles.sync} />
        </Link>
        <Link href="/settings/preferences" asChild>
          <CardMenu icon="settings" label={titles.preferences} />
        </Link>
        <Link href="/settings/help" asChild>
          <CardMenu icon="call" label={titles.help} />
        </Link>
        <Link href="/settings/about" asChild>
          <CardMenu icon="mobile_info" label={titles.about} />
        </Link>
      </View>
      <View style={styles.footer}>
        <Button label={text.logout} icon="turn_left" variant="tertiary" onPress={lock} fullWidth />
      </View>
    </Screen>
  );
}

/** Legacy profile card: initials, name and "Mi perfil" (PROF-02/03). Sits in `<Link asChild>`. */
function ProfileCard({ name, label, onPress }: { name: string; label: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={name ? `${name}, ${label}` : label}
      style={({ pressed }) => [styles.profile, pressed && styles.pressed]}
    >
      <Avatar name={name || "-"} size="md" />
      <View style={styles.profileText}>
        {name !== "" && (
          <Text variant="bodyLarge" weight="semibold" numberOfLines={1}>
            {name}
          </Text>
        )}
        <Text variant="bodyMedium" color="muted">
          {label}
        </Text>
      </View>
      <Icon name="chevron_right" size="sm" />
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    menu: {
      gap: theme.spacing.sm,
    },
    profile: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation1,
    },
    pressed: {
      backgroundColor: theme.colors.state.press,
    },
    profileText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    footer: {
      flex: 1,
      justifyContent: "flex-end",
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.lg,
    },
  }),
);
