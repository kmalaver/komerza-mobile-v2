import { router } from "expo-router";
import { Modal } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";

import { useLock } from "./lock-store";
import { UnlockForm } from "./unlock-form";

/**
 * Shown over the app after it comes back from the background. Unlike the
 * unlock route it doesn't touch navigation, so open screens and half-filled
 * forms stay mounted underneath.
 *
 * A RN `Modal` rather than an absolute `View` so it also covers native
 * modals and form sheets, and so Android back can't dismiss it.
 */
export function LockOverlay() {
  // Only over an unlocked app: when locked, /unlock is already the lock, and
  // showing both would ask for the PIN twice.
  const needsReauth = useLock((s) => s.isUnlocked && s.needsReauth);
  const reauth = useLock((s) => s.reauth);
  const takePendingHref = useLock((s) => s.takePendingHref);

  const onSuccess = () => {
    reauth();
    const href = takePendingHref();
    if (href) router.push(href);
  };

  return (
    <Modal
      visible={needsReauth}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={noop}
    >
      <PlaceholderScreen title="Locked">
        <UnlockForm onSuccess={onSuccess} />
      </PlaceholderScreen>
    </Modal>
  );
}

const noop = () => {};
