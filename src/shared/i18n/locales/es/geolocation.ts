export default {
  explainTitle: "Ubicación de las operaciones",
  explainMessage:
    "Tu organización registra dónde se hacen los créditos y los cobros. Komerza usa tu ubicación solo mientras usas la app.",
  continue: "Continuar",
  notNow: "Ahora no",
  blockedTitle: "Se necesita tu ubicación",
  retry: "Reintentar",
  searching: "Buscando…",
  openSettings: "Abrir ajustes",
  enableLocation: "Activar ubicación",
  /** By reason the location can't be used. */
  reason: {
    denied: "Komerza no tiene permiso para usar tu ubicación.",
    services_off: "La ubicación del teléfono está desactivada.",
    unavailable: "No se pudo obtener tu ubicación.",
    error: "Ocurrió un error al obtener tu ubicación.",
    low_accuracy: "La ubicación no es lo bastante precisa.",
    mocked: "La ubicación parece simulada.",
  },
  /** By operation: what happens without it. */
  consequence: {
    sale: "Sin ella no puedes registrar el crédito.",
    presale: "Sin ella no puedes enviar la solicitud de crédito.",
    payment: "Sin ella no puedes registrar el pago.",
    unpayment: "Sin ella no puedes registrar el no pago.",
  },
  chip: {
    searching: "Buscando ubicación…",
    ready: "Ubicación lista",
    accuracy: (meters: number) => `Ubicación ±${meters} m`,
    required: (text: string) => `${text} · obligatoria`,
  },
};
