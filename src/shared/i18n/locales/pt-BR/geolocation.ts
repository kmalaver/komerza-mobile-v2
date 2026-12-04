import type es from "../es/geolocation";

export default {
  explainTitle: "Localização das operações",
  explainMessage:
    "Sua organização registra onde cada empréstimo é criado e cada pagamento é registrado. O Komerza usa a localização apenas enquanto você usa o app, no momento de salvar a operação.\n\nEm seguida, o celular vai pedir a permissão.",
  continue: "Continuar",
  notNow: "Agora não",
  blockedTitle: "Sua localização é necessária",
  retry: "Tentar novamente",
  searching: "Buscando localização…",
  openSettings: "Abrir ajustes",
  enableLocation: "Ativar localização",
  reason: {
    denied: "O Komerza não tem permissão para usar a localização. Permita para continuar.",
    services_off: "A localização do celular está desligada. Ative-a para continuar.",
    unavailable:
      "Não foi possível obter a localização. Se você estiver em um lugar fechado, aproxime-se de uma janela ou vá para o ar livre e tente novamente.",
    error: "Não foi possível obter a localização. Tente novamente.",
    low_accuracy:
      "A localização não é precisa o suficiente. Ative a localização de alta precisão ou vá para o ar livre e tente novamente.",
    mocked: "Foi detectada uma localização simulada. Desative os apps de localização falsa e tente novamente.",
  },
  consequence: {
    sale: "Sua organização exige a localização para registrar empréstimos.",
    presale: "Sua organização exige a localização para enviar solicitações de empréstimo.",
    payment: "Sua organização exige a localização para registrar pagamentos.",
    unpayment: "Sua organização exige a localização para registrar não pagamentos.",
  },
  chip: {
    searching: "Buscando localização…",
    ready: "Localização pronta",
    accuracy: (meters: number) => `Localização pronta · ±${meters} m`,
    lowAccuracy: (meters: number) => `Localização imprecisa · ±${meters} m`,
    failed: {
      denied: "Sem permissão de localização",
      services_off: "Localização do celular desligada",
      unavailable: "Localização indisponível",
      error: "Localização indisponível",
    },
    required: (text: string) => `${text} · obrigatória`,
  },
} satisfies typeof es;
