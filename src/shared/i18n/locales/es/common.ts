export default {
  actions: {
    save: "Guardar",
    cancel: "Cancelar",
    done: "Listo",
    clear: "Limpiar",
    search: "Buscar",
    accept: "Aceptar",
    close: "Cerrar",
    back: "Atrás",
    showPassword: "Mostrar contraseña",
    hidePassword: "Ocultar contraseña",
  },
  form: {
    optional: "(opcional)",
    saveFailed: "No se pudo guardar.",
    discardTitle: "¿Descartar los cambios?",
    discardMessage: "Se perderá la información que ingresaste.",
    discard: "Descartar",
    keepEditing: "Seguir editando",
  },
  select: {
    placeholder: "Seleccionar…",
    empty: "No hay opciones disponibles.",
    noResults: (query: string) => `Sin resultados para “${query}”.`,
  },
  datePicker: {
    placeholder: "Selecciona una fecha",
  },
  errors: {
    network: "No se pudo conectar con el servidor. Revisa tu conexión.",
    generic: "Ocurrió un error. Intenta nuevamente.",
    requiresConnection: "Necesitas conexión a internet para esto.",
  },
  crash: {
    title: "Algo salió mal",
    message: "La pantalla no se pudo mostrar. Intenta de nuevo; si sigue pasando, cierra y vuelve a abrir la app.",
    retry: "Reintentar",
  },
  /** By code: payment frequency stored in the DB and sent by the API. */
  frequency: {
    daily: "Diaria",
    weekly: "Semanal",
    biweekly: "Quincenal",
    monthly: "Mensual",
  },
};
