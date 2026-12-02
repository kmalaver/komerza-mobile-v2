import { router } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/ui";
import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { MovementForm } from "./movement-form";
import { useMovement } from "./operations.queries";

/** Loads the movement and opens the form prefilled; a missing or non-editable one shows why. */
export function EditMovementScreen({ id }: { id: string }) {
  const t = useT();
  const { data: movement, isPending, isError, refetch } = useMovement(id);

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (isError) {
    return (
      <View style={styles.center}>
        <EmptyState icon="warning" title={t.operations.loadError} action={{ label: t.operations.retry, onPress: () => refetch() }} />
      </View>
    );
  }
  if (movement === null || !movement.editable) {
    const text = t.operations.detail;
    return (
      <View style={styles.center}>
        <EmptyState title={text.notFound} message={text.notFoundHint} action={{ label: text.back, onPress: () => router.back() }} />
      </View>
    );
  }

  return (
    <MovementForm
      mode="edit"
      category={movement.category}
      movementId={movement.id}
      initialValues={{
        movementTypeId: movement.movementTypeId,
        amount: movement.amount,
        comments: movement.comments,
        photos: movement.files.map((file) => ({ id: file.id, uri: file.uri })),
      }}
      currentType={movement.movementTypeName === null ? null : { id: movement.movementTypeId, name: movement.movementTypeName }}
    />
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface.default,
    },
  }),
);
