import type es from "../es/notifications";

export default {
  unread: (count: number) => `Unread (${count})`,
  earlier: "Earlier",
  empty: "You have no notifications",
  emptyMessage: "The office's answers to your requests will show here.",
} satisfies typeof es;
