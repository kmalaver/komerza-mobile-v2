export default {
  explainTitle: "Ubicación de las operaciones",
  explainMessage:
    "Tu organización registra dónde se crea cada crédito y se registra cada cobro. Komerza usa la ubicación solo mientras usas la app, en el momento de guardar la operación.\n\nA continuación el teléfono te pedirá el permiso.",
  continue: "Continuar",
  notNow: "Ahora no",
  blockedTitle: "Se necesita tu ubicación",
  retry: "Reintentar",
  searching: "Buscando ubicación…",
  openSettings: "Abrir ajustes",
  enableLocation: "Activar ubicación",
  /** By reason the location can't be used, with what to do about it. */
  reason: {
    denied: "Komerza no tiene permiso para usar la ubicación. Permítelo para continuar.",
    services_off: "La ubicación del teléfono está apagada. Actívala para continuar.",
    unavailable:
      "No se pudo obtener la ubicación. Si estás bajo techo, acércate a una ventana o sal al aire libre e intenta de nuevo.",
    error: "No se pudo obtener la ubicación. Intenta de nuevo.",
    low_accuracy:
      "La ubicación no es lo bastante precisa. Activa la ubicación de alta precisión o sal al aire libre e intenta de nuevo.",
    mocked: "Se detectó una ubicación simulada. Desactiva las apps de ubicación falsa e intenta de nuevo.",
  },
  /** By operation: why it's needed. */
  consequence: {
    sale: "Tu organización exige la ubicación para registrar créditos.",
    presale: "Tu organización exige la ubicación para enviar solicitudes de crédito.",
    payment: "Tu organización exige la ubicación para registrar pagos.",
    unpayment: "Tu organización exige la ubicación para registrar no pagos.",
  },
  chip: {
    searching: "Buscando ubicación…",
    ready: "Ubicación lista",
    accuracy: (meters: number) => `Ubicación lista · ±${meters} m`,
    lowAccuracy: (meters: number) => `Ubicación imprecisa · ±${meters} m`,
    /** Short, by reason the warm-up failed. */
    failed: {
      denied: "Sin permiso de ubicación",
      services_off: "Ubicación del teléfono apagada",
      unavailable: "Ubicación no disponible",
      error: "Ubicación no disponible",
    },
    required: (text: string) => `${text} · obligatoria`,
  },
};
