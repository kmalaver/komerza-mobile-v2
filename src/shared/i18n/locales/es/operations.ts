import { isOne } from "../../plural";

export default {
  search: "Buscar",
  /** By code: tabs of the list. */
  tabs: {
    all: "Todos",
    income: "Ingresos",
    withdrawal: "Retiros",
    expense: "Gastos",
  },
  /** By code: movement category. */
  category: {
    income: "Ingreso",
    withdrawal: "Retiro",
    expense: "Gasto",
  },
  /** By code: review status of an expense request. */
  status: {
    pending: "Pendiente",
    approved: "Aprobada",
    rejected: "Rechazada",
  },
  empty: "No hay movimientos.",
  emptyHint: "Los ingresos, retiros y gastos de la caja aparecen aquí.",
  noResults: "Ningún movimiento coincide con la búsqueda.",
  loadError: "No se pudieron cargar los movimientos.",
  retry: "Reintentar",
  view: (name: string) => `Ver ${name}`,
  form: {
    type: "Tipo",
    description: "Descripción",
    descriptionPlaceholder: "Selecciona una opción",
    noTypes: "No hay descripciones para esta categoría. Pide a la oficina que las cree.",
    amount: "Valor",
    comments: "Comentarios",
    photos: "Fotos",
    total: {
      income: "Valor total de ingresos",
      withdrawal: "Valor total de retiros",
      expense: "Valor total de gastos",
    },
    save: "Guardar movimiento",
    saveChanges: "Guardar cambios",
    submitForReview: "Enviar a estudio",
    cancel: "Cancelar",
    saveFailed: "No se pudo guardar el movimiento.",
    discardTitle: "¿Descartar el movimiento?",
    amountLimit: (total: string, limit: string) =>
      `El total de gastos (${total}) excede el límite diario (${limit}). Puedes enviarlo a estudio.`,
    countLimit: (count: number) =>
      `Has alcanzado el límite de ${count} ${isOne("es", count) ? "gasto" : "gastos"} por día. Puedes enviarlo a estudio.`,
    noPhotosTitle: "Movimiento sin imágenes",
    noPhotosMessage:
      "No has agregado imágenes de respaldo para este movimiento. Puedes continuar sin ellas o regresar para agregarlas.",
    addPhotos: "Agregar imágenes",
    continueWithout: "Continuar sin imágenes",
  },
  detail: {
    type: "Tipo de movimiento",
    amount: "Valor",
    description: "Descripción",
    comments: "Comentarios",
    photos: "Fotos",
    noPhotos: "No hay fotos adjuntas",
    edit: "Editar",
    delete: "Eliminar",
    back: "Volver",
    notFound: "Este movimiento ya no existe.",
    notFoundHint: "Puede que se haya eliminado o que la caja ya esté cerrada.",
    deleteTitle: "¿Estás seguro de eliminar este movimiento?",
    deleteMessage: "Esta acción no se puede deshacer.",
    deleteFailed: "No se pudo eliminar el movimiento.",
  },
  toast: {
    created: "El movimiento se creó exitosamente",
    updated: "El movimiento se editó exitosamente",
    deleted: "El movimiento se eliminó exitosamente",
    requested: "El pre-egreso se envió a estudio",
  },
  approvals: {
    presales: "Solicitudes de crédito",
    expenseRequests: "Pre-egresos",
    empty: "No hay pre-egresos en esta caja.",
    emptyHint: "Los movimientos que envías a estudio aparecen aquí con su estado.",
    loadError: "No se pudieron cargar los pre-egresos.",
    sheetTitle: "Pre-egreso",
    status: "Estado",
    rejectReason: "Motivo de rechazo",
  },
  validation: {
    descriptionRequired: "Selecciona una descripción.",
    amountRequired: "Ingresa el valor.",
    wholeNumber: "Ingresa un número entero.",
    amountMax: "El valor es demasiado alto.",
    commentsRequired: "Ingresa un comentario.",
    commentsMax: (max: number) => `Máximo ${max} caracteres.`,
  },
  errors: {
    noOpenCash: "No hay una caja abierta.",
    notFound: "El movimiento ya no existe.",
    otherCash: "Este movimiento es de otra caja y ya no se puede cambiar.",
  },
};
