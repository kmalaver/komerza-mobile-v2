import type es from "../es/access";

export default {
  unit: {
    title: "Detalhes da unidade",
    number: "Unidade",
    cashNumber: "N° do caixa",
    loanLimit: "Limite de empréstimos",
    expenseLimit: "Limite de despesas",
  },
  password: {
    label: "Senha",
    placeholder: "Digite sua senha",
    required: "A senha é obrigatória.",
    length: "A senha tem 4 dígitos.",
    wrong: "Senha incorreta.",
  },
  signIn: "Entrar",
  devicePin: "PIN do dispositivo",
  unpair: "Desvincular (só desenvolvimento)",
} satisfies typeof es;
