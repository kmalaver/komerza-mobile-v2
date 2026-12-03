import type es from "../es/nav";

export default {
  tabs: {
    home: "Home",
    sales: "Loans",
    collections: "Collections",
    operations: "Operations",
    more: "More",
  },
  titles: {
    newSale: "New loan",
    sale: "Loan details",
    editSale: "Edit loan",
    selectCustomer: "Registered client",
    newCustomer: "New client",
    payLoan: "Payment manager",
    unpayLoan: "Missed payment record",
    presale: "Loan application",
    customer: "Client information",
    editCustomer: "Edit client",
    newReference: "New reference",
    editReference: "Edit reference",
    newMovement: {
      income: "New income",
      withdrawal: "New withdrawal",
      expense: "New expense",
    },
    movement: "Transaction details",
    editMovement: "Edit transaction",
    approvals: "Pending approval",
    closeCash: "Close cash box",
    profile: "My profile",
    changePin: "Change PIN",
    preferences: "Preferences",
    notifications: "Notifications",
  },
} satisfies typeof es;
