import { router } from "expo-router";

import { haptics } from "@/shared/haptics";
import { CashClosedDialog } from "@/features/cash/cash-closed-dialog";
import { fetchCurrentCash, useOpenCash } from "@/features/cash/cash.queries";
import { useLock } from "@/features/lock/lock-store";
import { UnlockView } from "@/features/lock/unlock-view";
import { DownloadProgress } from "@/features/sync/download-progress";
import { useT } from "@/shared/i18n";

/**
 * Local login, shown on every launch. Returning from background uses
 * LockOverlay. Being unlocked here means there's no open cash (the guard lets
 * an open one into the app), which the cash-closed dialog explains.
 */
export default function UnlockScreen() {
  const t = useT();
  const isUnlocked = useLock((s) => s.isUnlocked);
  const unlock = useLock((s) => s.unlock);
  const takePendingHref = useLock((s) => s.takePendingHref);
  const { mutate: openCash, isPending, isSuccess, error } = useOpenCash();

  const onSuccess = async () => {
    // Fresh read: the cash may have opened since this screen mounted.
    const cash = await fetchCurrentCash();
    unlock();
    // A pending screen (e.g. a tapped notification) is taken either way: without
    // an open cash it's dropped, so it can't pop up later on another unlock.
    const href = takePendingHref();
    // Without an open cash the guard keeps this screen and the dialog shows.
    // withAnchor: the pending screen opens over the tabs.
    if (cash) router.replace(href ?? "/", { withAnchor: true });
  };

  // Opened on the server: the cash row arrives with its data in one sync
  // checkpoint, and the guard moves into the app then.
  if (isSuccess) {
    return <DownloadProgress title={t.cash.opening.title} message={t.cash.opening.message} />;
  }

  return (
    <>
      <UnlockView onSuccess={onSuccess} />
      <CashClosedDialog
        visible={isUnlocked}
        onOpen={() =>
          openCash(undefined, {
            onSuccess: () => haptics.success(),
            onError: () => haptics.error(),
          })
        }
        isOpening={isPending}
        openError={error}
      />
    </>
  );
}
