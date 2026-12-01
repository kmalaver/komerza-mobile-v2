import type es from "../es/sync";

export default {
  title: "Preparando o dispositivo",
  downloading: "Baixando os dados da unidade e do caixa…",
  connecting: "Conectando…",
  progress: (percent: string) => `${percent} baixado`,
  offline: "Sem conexão. O primeiro download precisa de internet; ele continua sozinho ao reconectar.",
  error: "O download teve um problema. Tentando novamente…",
} satisfies typeof es;
