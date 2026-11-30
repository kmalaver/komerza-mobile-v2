import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";

import { PlaceholderScreen } from "@/components/placeholder-screen";
import { usePairing } from "@/features/pairing/pairing-store";
import { startChangeListener } from "@/shared/db/change-listener";
import { connector } from "@/shared/db/connector";
import { powersync } from "@/shared/db/database";
import { subscribeStreams } from "@/shared/db/streams";
import { useT } from "@/shared/i18n";
import { themed } from "@/shared/theme";
import { startUploadWorker } from "@/shared/uploads/upload-worker";

/**
 * Mounted only while the device is paired, around both the unlock screen and
 * the app, since both read from the synced local DB (device password, unit).
 *
 * Connects once and stays connected while mounted (PowerSync reconnects on
 * its own after network loss). Until priority 1 (`v2_device`, catalogs) has
 * synced it shows a downloading screen; that flag persists in the DB, so only
 * the first pairing waits.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const deviceDataReady = useSyncExternalStore(subscribeStatus, getDeviceDataReady);

  useEffect(() => {
    let active = true;
    let releaseStreams: (() => void) | undefined;

    void subscribeStreams().then((release) => {
      if (!active) return release();
      releaseStreams = release;
      return powersync.connect(connector, { includeDefaultStreams: false });
    });
    const stopChanges = startChangeListener();
    const stopUploads = startUploadWorker();
    const stopUnlinkWatch = watchDeviceUnlinked();

    return () => {
      active = false;
      releaseStreams?.();
      stopChanges();
      stopUploads();
      stopUnlinkWatch();
      void powersync.disconnect();
    };
  }, []);

  if (!deviceDataReady) {
    return (
      <PlaceholderScreen title={t.pairing.title}>
        <ActivityIndicator />
        <Text style={styles.hint}>{t.pairing.downloading}</Text>
      </PlaceholderScreen>
    );
  }
  return children;
}

// Module scope: stable functions for useSyncExternalStore.
const subscribeStatus = (onChange: () => void) => powersync.registerListener({ statusChanged: onChange });
const getDeviceDataReady = () => powersync.currentStatus.statusForPriority(1)?.hasSynced === true;

/** The web app unlinked this device (`units.device_synced = 0`): pair again. */
function watchDeviceUnlinked(): () => void {
  return powersync.onChangeWithCallback(
    {
      onChange: async () => {
        const unit = await powersync.getOptional<{ device_synced: number | null }>(
          "SELECT device_synced FROM units LIMIT 1",
        );
        if (unit?.device_synced === 0) await usePairing.getState().unpair();
      },
    },
    { tables: ["units"], triggerImmediate: true },
  );
}

const styles = themed((theme) =>
  StyleSheet.create({
    hint: {
      fontSize: 13,
      textAlign: "center",
      color: theme.color.muted,
    },
  }),
);
