import { Link, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import {
  ActionBar,
  ActionBarLink,
  Button,
  Card,
  confirm,
  DataText,
  EmptyState,
  IconState,
  PhotoStrip,
  showToast,
  Text,
} from "@/components/ui";
import { haptics } from "@/shared/haptics";
import { LocalWriteError } from "@/shared/data/local-write-error";
import { useT } from "@/shared/i18n";
import { formatDate, formatMoney } from "@/shared/i18n/format";
import { theme, themed } from "@/shared/theme";
import { useRefresh } from "@/shared/use-refresh";

import { CATEGORY_LOOK } from "./movement-look";
import { useDeleteMovement, useMovement } from "./operations.queries";

/** One movement with its photos, and edit/delete while its cash is open (Figma "Detalle del movimiento"). */
export function MovementDetailScreen({ id }: { id: string }) {
  const t = useT();
  const text = t.operations.detail;
  const { data: movement, isPending, isError, refetch } = useMovement(id);
  const { mutateAsync: deleteMovement, isPending: isDeleting } = useDeleteMovement();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { refreshing, onRefresh } = useRefresh(refetch);

  if (isPending) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={theme.colors.icon.muted} />
      </View>
    );
  }
  if (isError) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState icon="warning" title={t.operations.loadError} action={{ label: t.operations.retry, onPress: () => refetch() }} />
      </View>
    );
  }
  if (movement === null) {
    return (
      <View style={[styles.screen, styles.center]}>
        <EmptyState
          title={text.notFound}
          message={text.notFoundHint}
          action={{ label: text.back, onPress: () => router.back() }}
        />
      </View>
    );
  }

  const category = t.operations.category[movement.category];

  async function remove() {
    const answer = await confirm({
      title: text.deleteTitle,
      description: text.deleteMessage,
      confirmLabel: text.delete,
    });
    if (answer !== "confirm") return;
    setDeleteError(null);
    try {
      await deleteMovement(id);
      haptics.success();
      showToast(t.operations.toast.deleted);
      router.back();
    } catch (error) {
      console.error(error);
      haptics.error();
      setDeleteError(error instanceof LocalWriteError ? error.message : text.deleteFailed);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.icon.muted} />}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="h3" color="default" role="heading">
              {movement.movementTypeName ?? category}
            </Text>
            <Text variant="bodyMedium" color="muted">
              {formatDate(new Date(movement.createdAt), "long")}
            </Text>
          </View>
          <IconState {...CATEGORY_LOOK[movement.category]} accessibilityLabel={category} />
        </View>
        <Card style={styles.card}>
          <View style={styles.pair}>
            <DataText label={text.type} value={category} style={styles.half} />
            <DataText label={text.amount} value={formatMoney(movement.amount)} style={styles.half} />
          </View>
          <DataText label={text.comments} value={movement.comments || "-"} />
          <DataText label={text.photos}>
            {movement.files.length > 0 ? (
              <PhotoStrip uris={movement.files.map((file) => file.uri)} />
            ) : (
              <Text variant="bodyLarge" weight="semibold">
                {text.noPhotos}
              </Text>
            )}
          </DataText>
        </Card>
      </ScrollView>
      <ActionBar tone="light">
        {deleteError !== null && (
          <Text variant="bodySmall" color="error" role="alert">
            {deleteError}
          </Text>
        )}
        {movement.editable && (
          <>
            <Link href={{ pathname: "/operations/[id]/edit", params: { id } }} asChild>
              <Button label={text.edit} icon="edit" fullWidth disabled={isDeleting} />
            </Link>
            <Button label={text.delete} icon="delete" variant="secondary" fullWidth loading={isDeleting} onPress={remove} />
          </>
        )}
        <ActionBarLink label={text.back} tone="light" onPress={() => router.back()} />
      </ActionBar>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    center: {
      alignItems: "center",
      justifyContent: "center",
    },
    content: {
      gap: theme.spacing.lg,
      padding: theme.spacing.md,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
    },
    headerText: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    card: {
      gap: theme.spacing.lg,
    },
    pair: {
      flexDirection: "row",
      gap: theme.spacing.md,
    },
    half: {
      flex: 1,
    },
  }),
);
