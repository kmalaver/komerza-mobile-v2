import type es from "../es/home";

export default {
  greeting: (name: string) => (name ? `Hi ${name}!` : "Hi!"),
  unit: (unitNumber: string, name: string) => (name ? `Unit: ${unitNumber} - ${name}` : `Unit: ${unitNumber}`),
  cash: {
    title: "Cash box close",
    showAmounts: "Show amounts",
    hideAmounts: "Hide amounts",
    current: "Current cash",
    initial: "Initial cash",
    collected: "Actual collections",
    expected: "Expected collections",
    progress: "Progress",
    close: "Close cash box",
  },
  shortcuts: {
    title: "Main operations",
    customers: "Customers",
    collections: "Collections",
    approvals: "Pending approval",
    pending: (count: number) => `${count} pending`,
  },
  activity: {
    title: "Recent activity",
    empty: "No recent activity",
    kinds: {
      loan: "Loan",
      payment: "Payment",
      unpayment: "Missed payment",
      expense: "Expense",
      withdrawal: "Withdrawal",
      income: "Income",
    },
  },
} satisfies typeof es;
