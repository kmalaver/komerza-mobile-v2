import type es from "../es/geolocation";

export default {
  explainTitle: "Localização das operações",
  explainMessage:
    "Sua organização registra onde os empréstimos e as cobranças são feitos. O Komerza usa sua localização só enquanto você usa o app.",
  continue: "Continuar",
  notNow: "Agora não",
  blockedTitle: "Sua localização é necessária",
  retry: "Tentar novamente",
  searching: "Buscando…",
  openSettings: "Abrir ajustes",
  enableLocation: "Ativar localização",
  reason: {
    denied: "O Komerza não tem permissão para usar sua localização.",
    services_off: "A localização do celular está desativada.",
    unavailable: "Não foi possível obter sua localização.",
    error: "Ocorreu um erro ao obter sua localização.",
    low_accuracy: "A localização não é precisa o suficiente.",
    mocked: "A localização parece simulada.",
  },
  consequence: {
    sale: "Sem ela você não pode registrar o empréstimo.",
    presale: "Sem ela você não pode enviar a solicitação de empréstimo.",
    payment: "Sem ela você não pode registrar o pagamento.",
    unpayment: "Sem ela você não pode registrar o não pagamento.",
  },
  chip: {
    searching: "Buscando localização…",
    ready: "Localização pronta",
    accuracy: (meters: number) => `Localização ±${meters} m`,
    required: (text: string) => `${text} · obrigatória`,
  },
} satisfies typeof es;
