import type es from "../es/notifications";

export default {
  unread: (count: number) => `Não lidas (${count})`,
  earlier: "Anteriores",
  empty: "Você não tem notificações",
  emptyMessage: "Aqui você verá as respostas do escritório às suas solicitações.",
} satisfies typeof es;
