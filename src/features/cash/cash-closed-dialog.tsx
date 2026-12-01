import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Text } from "@/components/ui/text";
import { useLock } from "@/features/lock/lock-store";
import { ApiError } from "@/shared/api/api-error";
import { useT } from "@/shared/i18n";
import { useIsOnline } from "@/shared/network";

import { useCanAutoOpenCash } from "./cash.queries";

type Props = {
  visible: boolean;
  onOpen: () => void;
  isOpening: boolean;
  openError: Error | null;
};

/**
 * Shown over the login when the password was right but there's no open cash
 * (Figma "Lo sentimos" dialog). Opens the cash when the unit allows it
 * (online only); otherwise it only explains. Dismissing locks again, back to
 * the password, as in the legacy app. If the cash opens while it's up, the
 * guard moves into the app on its own.
 */
export function CashClosedDialog({ visible, onOpen, isOpening, openError }: Props) {
  const t = useT();
  const isOnline = useIsOnline();
  const lock = useLock((s) => s.lock);
  const { data: canAutoOpen } = useCanAutoOpenCash();

  if (!canAutoOpen) {
    return (
      <Dialog
        visible={visible}
        onDismiss={lock}
        title={t.cash.closed.noCashTitle}
        description={t.cash.closed.noCash}
        actions={<Button label={t.cash.closed.understood} onPress={lock} fullWidth />}
      />
    );
  }

  return (
    <Dialog
      visible={visible}
      onDismiss={lock}
      title={t.cash.closed.openTitle}
      description={t.cash.closed.openMessage}
      actions={
        <>
          <Button
            label={t.cash.closed.open}
            icon="point_of_sale"
            fullWidth
            loading={isOpening}
            disabled={!isOnline}
            onPress={onOpen}
          />
          <Button label={t.common.actions.cancel} variant="secondary" fullWidth onPress={lock} />
        </>
      }
    >
      {!isOnline && <Text color="muted">{t.common.errors.requiresConnection}</Text>}
      {openError && (
        <Text color="error" role="alert">
          {openError instanceof ApiError && openError.message ? openError.message : t.common.errors.generic}
        </Text>
      )}
    </Dialog>
  );
}
