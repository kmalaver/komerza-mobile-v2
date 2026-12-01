import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { createCallable } from "react-call";

import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";

import { Button } from "./button";
import { Text } from "./text";

export type DialogProps = {
  visible: boolean;
  /** Back button / tap outside. Omit to make the dialog require an action. */
  onDismiss?: () => void;
  title: string;
  description?: string;
  /** Extra content between the text and the actions. */
  children?: ReactNode;
  /** Usually one or two full-width `Button`s, the main one first. */
  actions: ReactNode;
};

/** Centered modal dialog from the Figma "modal / Device=app" component. */
export function Dialog({ visible, onDismiss, title, description, children, actions }: DialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          disabled={onDismiss === undefined}
          accessible={false}
        />
        <View style={styles.card} role="alert">
          <View style={styles.content}>
            <Text variant="h3" color="default" role="heading">
              {title}
            </Text>
            {description !== undefined && <Text variant="bodyLarge">{description}</Text>}
            {children}
          </View>
          <View style={styles.actions}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}

export type ConfirmOptions = {
  title: string;
  description?: string;
  /** Defaults to "Aceptar". */
  confirmLabel?: string;
  /** Defaults to "Cancelar". */
  cancelLabel?: string;
};

/**
 * Imperative confirm dialog: `if (await confirm({ title })) ...`.
 * Resolves `true` on confirm, `false` on cancel or dismiss.
 * Needs `<ConfirmDialog />` mounted once (root layout).
 */
export const ConfirmDialog = createCallable<ConfirmOptions, boolean>(
  ({ call, title, description, confirmLabel, cancelLabel }) => {
    const t = useT();
    const cancel = () => call.end(false);

    return (
      <Dialog
        visible={!call.ended}
        onDismiss={cancel}
        title={title}
        description={description}
        actions={
          <>
            <Button
              label={confirmLabel ?? t.common.actions.accept}
              onPress={() => call.end(true)}
              fullWidth
            />
            <Button
              label={cancelLabel ?? t.common.actions.cancel}
              variant="secondary"
              onPress={cancel}
              fullWidth
            />
          </>
        }
      />
    );
  },
  // Lets the fade-out run before unmounting.
  200,
);

export const confirm = (options: ConfirmOptions) => ConfirmDialog.call(options);

const styles = themed((theme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "center",
      padding: theme.spacing.md,
      backgroundColor: theme.colors.surface.scrim,
    },
    card: {
      gap: theme.spacing.xl,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface.white,
      boxShadow: theme.shadows.elevation4,
    },
    content: {
      gap: theme.spacing.lg,
    },
    actions: {
      gap: theme.spacing.md,
    },
  }),
);
