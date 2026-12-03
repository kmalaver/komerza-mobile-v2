import { Link } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { CardMenu } from "@/components/ui/card-menu";
import { DataText } from "@/components/ui/data-text";
import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { useAdvisor } from "./settings.queries";
import type { Advisor } from "./settings.types";

/** PROF-11: empty values show a dash. */
const orDash = (value: string) => value || "-";

function fullName(advisor: Advisor) {
  return [advisor.firstName, advisor.secondName, advisor.firstLastName, advisor.secondLastName]
    .filter(Boolean)
    .join(" ");
}

/**
 * The advisor's profile, read-only as in the legacy app (PROF-15): the synced
 * advisor row and the way to change the password.
 */
export function ProfileScreen() {
  const t = useT();
  const text = t.settings.profile;
  const { data: advisor, isPending } = useAdvisor();

  if (isPending) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }

  const name = advisor ? fullName(advisor) : "";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {advisor && (
        <View style={styles.header}>
          <Avatar name={name || "-"} size="lg" />
          <Text variant="h3" weight="light" color="default" align="center">
            {orDash(name)}
          </Text>
        </View>
      )}
      <Card style={styles.card}>
        <Text variant="bodyLarge" role="heading">
          {text.personalData}
        </Text>
        <View style={styles.row}>
          <DataText label={text.document} value={orDash(advisor?.documentNumber ?? "")} style={styles.cell} />
          <DataText label={text.phone} value={orDash(advisor?.phoneNumber ?? "")} style={styles.cell} />
        </View>
        <DataText label={text.email} value={orDash(advisor?.email ?? "")} />
      </Card>
      <Link href="/settings/change-pin" asChild>
        <CardMenu icon="lock" label={text.changePassword} />
      </Link>
    </ScrollView>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
    },
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface.default,
    },
    header: {
      alignItems: "center",
      gap: theme.spacing.md,
    },
    card: {
      gap: theme.spacing.md,
    },
    row: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    cell: {
      flex: 1,
    },
  }),
);
