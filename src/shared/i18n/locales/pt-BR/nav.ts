import type es from "../es/nav";

export default {
  tabs: {
    home: "Início",
    sales: "Empréstimos",
    collections: "Cobrança",
    operations: "Operações",
    more: "Mais",
  },
  titles: {
    newSale: "Novo empréstimo",
    sale: "Detalhes do empréstimo",
    editSale: "Editar empréstimo",
    selectCustomer: "Cliente cadastrado",
    newCustomer: "Novo cliente",
    payLoan: "Gestor de pagamentos",
    unpayLoan: "Registro de não pagamento",
    presale: "Solicitação de empréstimo",
    customer: "Informações do cliente",
    editCustomer: "Editar cliente",
    newReference: "Nova referência",
    editReference: "Editar referência",
    newMovement: {
      income: "Nova entrada",
      withdrawal: "Nova retirada",
      expense: "Nova despesa",
    },
    movement: "Detalhes da movimentação",
    editMovement: "Editar movimentação",
    approvals: "Aguardando aprovação",
    closeCash: "Fechar caixa",
    profile: "Meu perfil",
    changePin: "Alterar PIN",
    preferences: "Preferências",
    notifications: "Notificações",
  },
} satisfies typeof es;
