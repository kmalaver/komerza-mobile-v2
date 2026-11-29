import type { PaymentFrequency } from "@/features/sales/new-sale-schema";

import { isOne } from "../../plural";
import type es from "../es/sales";

const PAYMENTS: Record<PaymentFrequency, string> = {
  daily: "daily",
  weekly: "weekly",
  biweekly: "semi-monthly",
  monthly: "monthly",
};

export default {
  form: {
    customerSection: "Client",
    loanSection: "Loan",
    customerName: "Full name",
    documentNumber: "ID number",
    documentNumberHint: "Digits only, without dots.",
    phone: "Phone",
    city: "City",
    cityPlaceholder: "Select a city",
    amount: "Loan amount",
    installments: "Installments",
    frequency: "Payment frequency",
    firstPaymentDate: "First payment date",
    save: "Save",
    saving: "Saving loan",
    saveLabel: "Save loan",
    saveFailed: "Couldn't save the loan.",
    discardTitle: "Discard this loan?",
  },
  list: {
    newSale: "New loan",
    empty: "No loans yet.",
  },
  detail: {
    notFound: "This loan no longer exists.",
  },
  validation: {
    customerNameRequired: "Enter the client's name.",
    customerNameMax: (max: number) => `Use ${max} characters or fewer.`,
    documentNumberRequired: "Enter the ID number.",
    documentNumberFormat: "Use 5 to 12 digits, without dots or spaces.",
    phoneFormat: "Use 7 to 15 digits.",
    amountRequired: "Enter the loan amount.",
    wholeNumber: "Use whole numbers only.",
    amountMin: "The amount must be greater than 0.",
    installmentsRequired: "Enter the number of installments.",
    installmentsMin: "At least 1 installment.",
    installmentsMax: (max: number) => `At most ${max} installments.`,
    frequencyRequired: "Choose how often the client pays.",
    firstPaymentDateRequired: "Choose the first payment date.",
    firstPaymentDateInvalid: "Choose a valid date.",
    firstPaymentDatePast: "The first payment can't be in the past.",
  },
  /** "8 weekly installments of $ 18,750" */
  installmentSummary: (count: number, each: string, frequency: PaymentFrequency) =>
    `${count} ${PAYMENTS[frequency]} ${isOne("en", count) ? "installment" : "installments"} of ${each}`,
} satisfies typeof es;
