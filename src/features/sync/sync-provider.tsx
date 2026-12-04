import { type ReactNode, useEffect } from "react";

import { usePairing } from "@/features/pairing/pairing-store";
import { startChangeListener } from "@/shared/db/change-listener";
import { connector } from "@/shared/db/connector";
import { powersync } from "@/shared/db/database";
import { subscribeStreams } from "@/shared/db/streams";
import { setMoneyCountry } from "@/shared/i18n/money";
import { startUploadWorker } from "@/shared/uploads/upload-worker";

import { DownloadProgress } from "./download-progress";
import { useHasSynced } from "./use-sync-status";

/** Only the streams `subscribeStreams` asks for. Also used by "Sincronizar ahora" (sync-now.ts). */
export const CONNECT_OPTIONS = { includeDefaultStreams: false };

/**
 * Mounted only while the device is paired, around both the unlock screen and
 * the app, since both read from the synced local DB (device password, unit).
 *
 * Connects once and stays connected while mounted (PowerSync reconnects on
 * its own after network loss). Until the first full sync completes it shows
 * the download progress. All v2 streams share one priority, so `hasSynced`
 * means every table is consistent; it persists in the DB, so
 * only the first pairing waits. The tabs have their own gate on the open
 * cash row, in (paired)/_layout.tsx.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  // Re-renders only when it changes, not on every sync status change.
  const hasSynced = useHasSynced();

  useEffect(() => {
    let active = true;
    let releaseStreams: (() => void) | undefined;

    void subscribeStreams().then((release) => {
      if (!active) return release();
      releaseStreams = release;
      return powersync.connect(connector, CONNECT_OPTIONS);
    });
    const stopChanges = startChangeListener();
    const stopUploads = startUploadWorker();
    const stopUnitWatch = watchUnit();

    return () => {
      active = false;
      releaseStreams?.();
      stopChanges();
      stopUploads();
      stopUnitWatch();
      void powersync.disconnect();
    };
  }, []);

  // Still opening the DB (the native splash is up meanwhile): render nothing
  // rather than a download screen the device may not need.
  if (hasSynced === undefined) return null;
  if (!hasSynced) return <DownloadProgress />;
  return children;
}

/**
 * Follows the unit row: money is shown in its country's currency (also after
 * re-pairing or a country change from sync), and when the web app unlinks
 * this device (`units.device_synced = 0`) it pairs again.
 */
function watchUnit(): () => void {
  return powersync.onChangeWithCallback(
    {
      onChange: async () => {
        const unit = await powersync.getOptional<{ device_synced: number | null; country_id: number | null }>(
          "SELECT device_synced, country_id FROM units LIMIT 1",
        );
        setMoneyCountry(unit?.country_id);
        if (unit?.device_synced === 0) await usePairing.getState().unpair();
      },
    },
    { tables: ["units"], triggerImmediate: true },
  );
}
