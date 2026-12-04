import { useState } from "react";
import { createCallable } from "react-call";

import { Button, Dialog } from "@/components/ui";
import { useT } from "@/shared/i18n";

import type { BlockReason, GeoOperation } from "./geo.rules";
import { openLocationSettings } from "./locator";

type Props = {
  reason: BlockReason;
  operation: GeoOperation;
  /** Captures again; resolves null when the location is now good, else the new reason. */
  retry: () => Promise<BlockReason | null>;
};

/**
 * "Location needed" (required mode only, GEO-51..58). Resolves true once a
 * retry got a good location, false on cancel. Settings leaves it open.
 * Mounted once in the app layout.
 */
export const LocationBlockedDialog = createCallable<Props, boolean>(({ call, reason: initialReason, operation, retry }) => {
  const t = useT();
  const text = t.geolocation;
  const [reason, setReason] = useState(initialReason);
  const [retrying, setRetrying] = useState(false);

  async function onRetry() {
    setRetrying(true);
    try {
      const next = await retry();
      if (next === null) call.end(true);
      else setReason(next);
    } finally {
      setRetrying(false);
    }
  }

  return (
    <Dialog
      visible={!call.ended}
      // GEO-55: can't be dismissed while retrying.
      onDismiss={retrying ? undefined : () => call.end(false)}
      title={text.blockedTitle}
      description={`${text.reason[reason]}\n\n${text.consequence[operation]}`}
      actions={
        <>
          <Button label={retrying ? text.searching : text.retry} fullWidth loading={retrying} onPress={onRetry} />
          <Button
            label={reason === "services_off" ? text.enableLocation : text.openSettings}
            variant="secondary"
            fullWidth
            onPress={() => openLocationSettings(reason === "services_off")}
          />
          <Button label={t.common.actions.cancel} variant="secondary" fullWidth disabled={retrying} onPress={() => call.end(false)} />
        </>
      }
    />
  );
},
// Lets the fade-out run before unmounting.
200);
