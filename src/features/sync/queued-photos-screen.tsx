import { LegendList } from "@legendapp/list/react-native";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useT } from "@/shared/i18n";
import { formatDateTime, formatFileSize } from "@/shared/i18n/format";
import { themed } from "@/shared/theme";

import { useQueuedPhotos } from "./sync.queries";
import type { QueuedPhoto } from "./sync.types";

const ROW_HEIGHT = 88;
/** Thumbnail side, a one-off of this list. */
const THUMB_SIZE = 56;

/** Photos waiting to upload or that failed, oldest first. "Sincronizar ahora" retries them all. */
export function QueuedPhotosScreen() {
  const text = useT().sync.photos;
  const photos = useQueuedPhotos().data ?? [];

  return (
    <LegendList
      data={photos}
      keyExtractor={(photo) => photo.id}
      estimatedItemSize={ROW_HEIGHT}
      recycleItems
      style={styles.list}
      contentContainerStyle={styles.content}
      ListEmptyComponent={<EmptyState icon="photo_library" title={text.empty} message={text.emptyMessage} />}
      renderItem={({ item }) => <PhotoRow photo={item} />}
    />
  );
}

function PhotoRow({ photo }: { photo: QueuedPhoto }) {
  const text = useT().sync.photos;
  const failed = photo.state === "failed";
  return (
    <View style={styles.row}>
      <PhotoThumb uri={photo.uri} />
      <View style={styles.text}>
        <Text variant="bodyLarge" weight="semibold" color={failed ? "error" : "default"}>
          {failed ? text.failed : text.queued}
        </Text>
        <Text variant="bodySmall" color="muted">
          {[formatDateTime(new Date(photo.createdAt), "short"), formatFileSize(photo.size), text.attempts(photo.attempts)].join(" · ")}
        </Text>
        {photo.lastError !== null && (
          <Text variant="bodySmall" color="disabled" numberOfLines={2}>
            {photo.lastError}
          </Text>
        )}
      </View>
    </View>
  );
}

/** The local copy, or a placeholder when the file is gone. Also used by the issues list. */
export function PhotoThumb({ uri }: { uri: string | null }) {
  return (
    <View style={styles.thumb}>
      {uri !== null ? (
        <Image source={uri} style={styles.image} contentFit="cover" recyclingKey={uri} />
      ) : (
        <Icon name="photo_camera" size="md" color="disabled" />
      )}
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    list: {
      flex: 1,
      backgroundColor: theme.colors.surface.default,
    },
    content: {
      flexGrow: 1,
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
    },
    text: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    thumb: {
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface.default,
    },
    image: {
      width: "100%",
      height: "100%",
    },
  }),
);
