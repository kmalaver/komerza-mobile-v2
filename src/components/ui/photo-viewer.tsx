import { Image } from "expo-image";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/shared/i18n";
import { theme, themed } from "@/shared/theme";

import { IconButton } from "./icon-button";
import { Text } from "./text";

export type PhotoViewerProps = {
  uris: readonly string[];
  /** Photo shown first; null keeps the viewer closed. */
  index: number | null;
  onClose: () => void;
};

/** Full-screen photos, swiping sideways between them (opened from a thumbnail). */
export function PhotoViewer({ uris, index, onClose }: PhotoViewerProps) {
  return (
    <Modal
      visible={index !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Keyed so each opening starts at the tapped photo. */}
      {index !== null && <Pages key={index} uris={uris} initialIndex={index} onClose={onClose} />}
    </Modal>
  );
}

function Pages({ uris, initialIndex, onClose }: { uris: readonly string[]; initialIndex: number; onClose: () => void }) {
  const t = useT();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(initialIndex);

  return (
    <View style={styles.backdrop}>
      {/* A handful of photos at most: a paging ScrollView, not a list. */}
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: initialIndex * width, y: 0 }}
        onMomentumScrollEnd={(event) => setCurrent(Math.round(event.nativeEvent.contentOffset.x / width))}
      >
        {uris.map((uri, i) => (
          <Image
            key={uri}
            source={uri}
            style={[styles.photo, { width }]}
            contentFit="contain"
            accessibilityLabel={t.common.photos.photo(i + 1)}
          />
        ))}
      </ScrollView>
      <View style={[styles.top, { paddingTop: insets.top + theme.spacing.sm }]}>
        <Text variant="bodyLarge" weight="semibold" color="inverse" accessibilityLiveRegion="polite">
          {uris.length > 1 ? t.common.photos.position(current + 1, uris.length) : ""}
        </Text>
        <IconButton icon="close" variant="white" accessibilityLabel={t.common.actions.close} onPress={onClose} />
      </View>
    </View>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: theme.colors.surface.media,
    },
    photo: {
      height: "100%",
    },
    top: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
    },
  }),
);
