/** Home tab. */
export default {
  greeting: (name: string) => (name ? `¡Hola ${name}!` : "¡Hola!"),
  unit: (unitNumber: string, name: string) => (name ? `Unidad: ${unitNumber} - ${name}` : `Unidad: ${unitNumber}`),
  cash: {
    title: "Cierre de caja",
    showAmounts: "Mostrar montos",
    hideAmounts: "Ocultar montos",
    current: "Caja actual",
    initial: "Caja inicial",
    collected: "Recaudo actual",
    expected: "Recaudo pretendido",
    progress: "Progreso",
    close: "Cerrar caja",
  },
  shortcuts: {
    title: "Operaciones principales",
    customers: "Clientes",
    collections: "Recaudo",
    approvals: "Pendientes por aprobar",
    pending: (count: number) => `${count} pendientes`,
  },
  activity: {
    title: "Actividad reciente",
    empty: "Sin actividad reciente",
    /** By kind: subtitle of each line. */
    kinds: {
      loan: "Crédito",
      payment: "Pago",
      unpayment: "No pago",
      expense: "Gasto",
      withdrawal: "Retiro",
      income: "Ingreso",
    },
  },
};
