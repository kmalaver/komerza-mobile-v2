import { isOne } from "../../plural";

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
  photos: {
    attach: "Adjuntar foto",
    library: "Galería",
    camera: "Cámara",
    remove: (n: number) => `Eliminar foto ${n}`,
    photo: (n: number) => `Foto ${n}`,
    limit: (max: number) => `Puedes adjuntar hasta ${max} fotos.`,
    cameraDenied: "Permite el acceso a la cámara en los ajustes del teléfono para tomar fotos.",
    openSettings: "Abrir ajustes",
    failed: (count: number) =>
      isOne("es", count) ? "No se pudo cargar 1 foto. Intenta de nuevo." : `No se pudieron cargar ${count} fotos. Intenta de nuevo.`,
    view: (n: number) => `Ver foto ${n}`,
    position: (n: number, total: number) => `${n} / ${total}`,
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
