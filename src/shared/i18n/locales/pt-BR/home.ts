import type es from "../es/home";

export default {
  greeting: (name: string) => (name ? `Olá, ${name}!` : "Olá!"),
  unit: (unitNumber: string, name: string) => (name ? `Unidade: ${unitNumber} - ${name}` : `Unidade: ${unitNumber}`),
  cash: {
    title: "Fechamento de caixa",
    showAmounts: "Mostrar valores",
    hideAmounts: "Ocultar valores",
    current: "Caixa atual",
    initial: "Caixa inicial",
    collected: "Cobrança realizada",
    expected: "Cobrança prevista",
    progress: "Progresso",
    close: "Fechar caixa",
  },
  shortcuts: {
    title: "Operações principais",
    customers: "Clientes",
    collections: "Cobrança",
    approvals: "Pendentes de aprovação",
    pending: (count: number) => `${count} pendentes`,
  },
  activity: {
    title: "Atividade recente",
    empty: "Sem atividade recente",
    kinds: {
      loan: "Empréstimo",
      payment: "Pagamento",
      unpayment: "Não pagamento",
      expense: "Despesa",
      withdrawal: "Retirada",
      income: "Entrada",
    },
  },
} satisfies typeof es;
