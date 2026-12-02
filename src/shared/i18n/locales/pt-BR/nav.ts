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
    sale: "Empréstimo",
    presale: "Solicitação de empréstimo",
    customer: "Cliente",
    editCustomer: "Editar cliente",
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
