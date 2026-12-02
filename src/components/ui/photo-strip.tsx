import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { IconButton } from "./icon-button";
import { PhotoViewer } from "./photo-viewer";

/** Figma photo thumbnail, used only here. */
const THUMB_SIZE = 72;

export type PhotoStripProps = {
  uris: readonly string[];
  /** Adds a delete button to each thumbnail. */
  onRemove?: (index: number) => void;
};

/**
 * Row of 72px photo thumbnails (Figma "photos"), wrapping when they don't
 * fit. Tapping one opens the photos full screen.
 */
export function PhotoStrip({ uris, onRemove }: PhotoStripProps) {
  const t = useT();
  const [viewing, setViewing] = useState<number | null>(null);
  return (
    <View style={styles.strip}>
      {uris.map((uri, index) => (
        <View key={uri} style={styles.thumb}>
          <Pressable
            onPress={() => setViewing(index)}
            role="button"
            accessibilityLabel={t.common.photos.view(index + 1)}
            style={({ pressed }) => [styles.image, pressed && styles.pressed]}
          >
            <Image source={uri} style={styles.image} contentFit="cover" transition={150} />
          </Pressable>
          {onRemove !== undefined && (
            <View style={styles.remove}>
              <IconButton
                icon="delete"
                size="sm"
                variant="white"
                accessibilityLabel={t.common.photos.remove(index + 1)}
                onPress={() => onRemove(index)}
              />
            </View>
          )}
        </View>
      ))}
      <PhotoViewer uris={uris} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    strip: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    thumb: {
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      borderRadius: theme.radius.sm,
      overflow: "hidden",
      backgroundColor: theme.colors.surface.strong,
    },
    image: {
      flex: 1,
    },
    pressed: {
      opacity: theme.opacity.disabled,
    },
    remove: {
      position: "absolute",
      top: theme.spacing.xs,
      right: theme.spacing.xs,
    },
  }),
);
