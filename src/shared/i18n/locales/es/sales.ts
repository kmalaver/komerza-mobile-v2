import type { PaymentFrequency } from "@/features/sales/new-sale-schema";

import { isOne } from "../../plural";

const PAYMENTS: Record<PaymentFrequency, [one: string, other: string]> = {
  daily: ["cuota diaria", "cuotas diarias"],
  weekly: ["cuota semanal", "cuotas semanales"],
  biweekly: ["cuota quincenal", "cuotas quincenales"],
  monthly: ["cuota mensual", "cuotas mensuales"],
};

export default {
  form: {
    customerSection: "Cliente",
    loanSection: "Crédito",
    customerName: "Nombre completo",
    documentNumber: "Número de documento",
    documentNumberHint: "Solo números, sin puntos.",
    phone: "Teléfono",
    city: "Ciudad",
    cityPlaceholder: "Selecciona una ciudad",
    amount: "Valor del crédito",
    installments: "Cuotas",
    frequency: "Frecuencia de pago",
    firstPaymentDate: "Fecha del primer pago",
    save: "Guardar",
    saving: "Guardando crédito",
    saveLabel: "Guardar crédito",
    saveFailed: "No se pudo guardar el crédito.",
    discardTitle: "¿Descartar este crédito?",
  },
  list: {
    newSale: "Nuevo crédito",
    empty: "Todavía no hay créditos.",
  },
  detail: {
    notFound: "Este crédito ya no existe.",
  },
  validation: {
    customerNameRequired: "Ingresa el nombre del cliente.",
    customerNameMax: (max: number) => `Usa máximo ${max} caracteres.`,
    documentNumberRequired: "Ingresa el número de documento.",
    documentNumberFormat: "Usa de 5 a 12 dígitos, sin puntos ni espacios.",
    phoneFormat: "Usa de 7 a 15 dígitos.",
    amountRequired: "Ingresa el valor del crédito.",
    wholeNumber: "Usa solo números enteros.",
    amountMin: "El valor debe ser mayor que 0.",
    installmentsRequired: "Ingresa el número de cuotas.",
    installmentsMin: "Mínimo 1 cuota.",
    installmentsMax: (max: number) => `Máximo ${max} cuotas.`,
    frequencyRequired: "Elige cada cuánto paga el cliente.",
    firstPaymentDateRequired: "Elige la fecha del primer pago.",
    firstPaymentDateInvalid: "Elige una fecha válida.",
    firstPaymentDatePast: "El primer pago no puede ser en el pasado.",
  },
  /** "8 cuotas semanales de $ 18.750" */
  installmentSummary: (count: number, each: string, frequency: PaymentFrequency) =>
    `${count} ${PAYMENTS[frequency][isOne("es", count) ? 0 : 1]} de ${each}`,
};
