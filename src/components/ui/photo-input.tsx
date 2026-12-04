import { useImperativeHandle, useState, type Ref } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { haptics } from "@/shared/haptics";
import { useT } from "@/shared/i18n";
import { openAppSettings, pickPhotos, type PhotoSource } from "@/shared/photos/pick-photos";
import type { Photo } from "@/shared/photos/photo";
import { themed } from "@/shared/theme";

import { Button } from "./button";
import type { FieldHandle } from "./field-trigger";
import { Icon, type IconName } from "./icon";
import { PhotoStrip } from "./photo-strip";
import { dismissKeyboard, Sheet } from "./sheet";
import { Text } from "./text";

/**
 * On iOS the native sheet must be gone before the picker opens, or it refuses
 * to present it; nothing reports the end of the dismiss animation, so wait it
 * out. Android launches the picker fine while the sheet hides.
 */
const SHEET_CLOSE_MS = Platform.OS === "ios" ? 350 : 0;

export type PhotoInputProps = {
  /** `focus()` opens the library/camera choice, so forms can send the user there. */
  ref?: Ref<FieldHandle>;
  value: readonly Photo[];
  onValueChange: (photos: Photo[]) => void;
  /** Most photos allowed; the button turns off at the limit. */
  max: number;
  disabled?: boolean;
  /** Called with false when the choice closes, so forms can mark the field as touched. */
  onOpenChange?: (isOpen: boolean) => void;
  accessibilityHint?: string;
};

/**
 * Photos with remove buttons and "Adjuntar foto", which offers the photo
 * library or the camera (Figma "photos" + "Adjuntar foto"). New photos come
 * back compressed, as local URIs without an `id`.
 */
export function PhotoInput({
  ref,
  value,
  onValueChange,
  max,
  disabled = false,
  onOpenChange,
  accessibilityHint,
}: PhotoInputProps) {
  const text = useT().common.photos;
  const [isChoosing, setIsChoosing] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraDenied, setCameraDenied] = useState(false);
  const isFull = value.length >= max;

  const open = async () => {
    if (disabled || isFull) return;
    await dismissKeyboard();
    setIsChoosing(true);
    onOpenChange?.(true);
  };

  const close = () => {
    setIsChoosing(false);
    onOpenChange?.(false);
  };

  useImperativeHandle(ref, () => ({ focus: open }));

  const choose = async (source: PhotoSource) => {
    close();
    setError(null);
    setCameraDenied(false);
    setIsPicking(true);
    try {
      if (SHEET_CLOSE_MS > 0) await new Promise((resolve) => setTimeout(resolve, SHEET_CLOSE_MS));
      const result = await pickPhotos(source, max - value.length);
      if (result.status === "denied") {
        haptics.warning();
        setError(text.cameraDenied);
        setCameraDenied(true);
      }
      if (result.status === "picked") {
        if (result.uris.length > 0) onValueChange([...value, ...result.uris.map((uri) => ({ uri }))]);
        if (result.failed > 0) {
          haptics.error();
          setError(text.failed(result.failed));
        }
      }
    } catch (pickError) {
      console.error(pickError);
      haptics.error();
      setError(text.failed(1));
    } finally {
      setIsPicking(false);
    }
  };

  return (
    <View style={styles.field}>
      {value.length > 0 && (
        <PhotoStrip
          uris={value.map((photo) => photo.uri)}
          onRemove={disabled ? undefined : (index) => onValueChange(value.filter((_, i) => i !== index))}
        />
      )}
      <Button
        label={text.attach}
        icon="photo_camera"
        variant="tertiary"
        fullWidth
        loading={isPicking}
        disabled={disabled || isFull}
        accessibilityHint={isFull ? text.limit(max) : accessibilityHint}
        onPress={open}
      />
      {isFull && (
        <Text variant="bodySmall" color="muted">
          {text.limit(max)}
        </Text>
      )}
      {error !== null && (
        <Text variant="bodySmall" color="error" role="alert">
          {error}
        </Text>
      )}
      {cameraDenied && <Button label={text.openSettings} variant="tertiary" fullWidth onPress={() => void openAppSettings()} />}
      <Sheet isPresented={isChoosing} onDismiss={close} title={text.attach}>
        <View style={styles.options}>
          <SourceRow icon="photo_library" label={text.library} onPress={() => choose("library")} />
          <SourceRow icon="photo_camera" label={text.camera} onPress={() => choose("camera")} />
        </View>
      </Sheet>
    </View>
  );
}

function SourceRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      role="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Icon name={icon} size="sm" color="contrast" />
      <Text variant="bodyLarge">{label}</Text>
    </Pressable>
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    field: {
      gap: theme.spacing.md,
    },
    options: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.lg,
    },
    row: {
      minHeight: theme.sizes.listRow,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm2,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.sm,
    },
    rowPressed: {
      backgroundColor: theme.colors.state.hover,
    },
  }),
);
