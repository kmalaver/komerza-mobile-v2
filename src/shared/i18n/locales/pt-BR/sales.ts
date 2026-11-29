import type { PaymentFrequency } from "@/features/sales/new-sale-schema";

import { isOne } from "../../plural";
import type es from "../es/sales";

const PAYMENTS: Record<PaymentFrequency, [one: string, other: string]> = {
  daily: ["parcela diária", "parcelas diárias"],
  weekly: ["parcela semanal", "parcelas semanais"],
  biweekly: ["parcela quinzenal", "parcelas quinzenais"],
  monthly: ["parcela mensal", "parcelas mensais"],
};

export default {
  form: {
    customerSection: "Cliente",
    loanSection: "Empréstimo",
    customerName: "Nome completo",
    documentNumber: "Número do documento",
    documentNumberHint: "Somente números, sem pontos.",
    phone: "Telefone",
    city: "Cidade",
    cityPlaceholder: "Selecione uma cidade",
    amount: "Valor do empréstimo",
    installments: "Parcelas",
    frequency: "Frequência de pagamento",
    firstPaymentDate: "Data do primeiro pagamento",
    save: "Salvar",
    saving: "Salvando empréstimo",
    saveLabel: "Salvar empréstimo",
    saveFailed: "Não foi possível salvar o empréstimo.",
    discardTitle: "Descartar este empréstimo?",
  },
  list: {
    newSale: "Novo empréstimo",
    empty: "Ainda não há empréstimos.",
  },
  detail: {
    notFound: "Este empréstimo não existe mais.",
  },
  validation: {
    customerNameRequired: "Informe o nome do cliente.",
    customerNameMax: (max: number) => `Use no máximo ${max} caracteres.`,
    documentNumberRequired: "Informe o número do documento.",
    documentNumberFormat: "Use de 5 a 12 dígitos, sem pontos nem espaços.",
    phoneFormat: "Use de 7 a 15 dígitos.",
    amountRequired: "Informe o valor do empréstimo.",
    wholeNumber: "Use apenas números inteiros.",
    amountMin: "O valor deve ser maior que 0.",
    installmentsRequired: "Informe o número de parcelas.",
    installmentsMin: "No mínimo 1 parcela.",
    installmentsMax: (max: number) => `No máximo ${max} parcelas.`,
    frequencyRequired: "Escolha com que frequência o cliente paga.",
    firstPaymentDateRequired: "Escolha a data do primeiro pagamento.",
    firstPaymentDateInvalid: "Escolha uma data válida.",
    firstPaymentDatePast: "O primeiro pagamento não pode ser no passado.",
  },
  /** "8 parcelas semanais de R$ 18.750" */
  installmentSummary: (count: number, each: string, frequency: PaymentFrequency) =>
    `${count} ${PAYMENTS[frequency][isOne("pt-BR", count) ? 0 : 1]} de ${each}`,
} satisfies typeof es;
