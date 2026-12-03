/** Kinds the server sends in `data.type`; cash opened and device paired have none. */
export type NotificationType = "payment_approval_review" | "presale_review" | "pre_movement_review";

/** One inbox entry, as the app uses it. Title and body come already translated by the server. */
export type AppNotification = {
  id: string;
  type: string | null;
  title: string;
  body: string;
  /** Push `additionalData` / inbox `data`: ids and the office's verdict. */
  data: Record<string, unknown> | null;
  /** ISO timestamp. */
  receivedAt: string;
};

/** One fetch of the server inbox. */
export type InboxPage = {
  items: AppNotification[];
  /** When the unit's open cash opened; null without an open cash (NOTIF-11). */
  openedAt: string | null;
};
