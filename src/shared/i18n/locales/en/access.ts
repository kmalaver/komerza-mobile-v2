import type es from "../es/access";

export default {
  unit: {
    title: "Unit details",
    number: "Unit",
    cashNumber: "Cash box no.",
    loanLimit: "Loan limit",
    expenseLimit: "Expense limit",
  },
  password: {
    label: "Password",
    placeholder: "Enter your password",
    required: "The password is required.",
    length: "The password has 4 digits.",
    wrong: "Wrong password.",
  },
  signIn: "Sign in",
  devicePin: "Device PIN",
  unpair: "Unpair (development only)",
} satisfies typeof es;
