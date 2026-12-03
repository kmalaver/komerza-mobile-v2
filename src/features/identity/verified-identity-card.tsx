import dayjs from "dayjs";
import { StyleSheet, View } from "react-native";

import { Card, DataText, Icon, Text } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { formatDate } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import type { VerifiedIdentity } from "./identity.types";

/**
 * The verified document's data, read only: on the new client form (verify
 * first), and in place of the locked fields when editing (CUST-24/72).
 * `missing`: some identity field wasn't read and the form asks it.
 */
export function VerifiedIdentityCard({
  identity,
  documentTypeLabel,
  missing = false,
}: {
  identity: VerifiedIdentity;
  /** null: not read (asked below). */
  documentTypeLabel: string | null;
  missing?: boolean;
}) {
  const text = useT().identity.verifiedIdentity;
  const name = [identity.firstName, identity.lastName].filter(Boolean).join(" ");
  const document = [documentTypeLabel, identity.documentNumber].filter(Boolean).join(" ");
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Icon name="check_circle" size="sm" color="success" />
        <Text variant="label" weight="bold" role="heading">
          {text.title}
        </Text>
      </View>
      {name !== "" && <DataText label={text.name} value={name} />}
      {document !== "" && <DataText label={text.document} value={document} />}
      {identity.birthDate && <DataText label={text.birthDate} value={formatDate(dayjs(identity.birthDate).toDate())} />}
      {missing && (
        <Text variant="bodySmall" color="muted">
          {text.missing}
        </Text>
      )}
    </Card>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    card: {
      gap: theme.spacing.sm2,
      padding: theme.spacing.lg,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
  }),
);
