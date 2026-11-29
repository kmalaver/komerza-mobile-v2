import type es from "../es/common";

export default {
  actions: {
    save: "Save",
    cancel: "Cancel",
    done: "Done",
    clear: "Clear",
    search: "Search",
  },
  form: {
    optional: "(optional)",
    saveFailed: "Couldn't save.",
    discardTitle: "Discard changes?",
    discardMessage: "The information you entered will be lost.",
    discard: "Discard",
    keepEditing: "Keep editing",
  },
  select: {
    placeholder: "Select…",
    empty: "No options available.",
    noResults: (query: string) => `No results for “${query}”.`,
  },
  datePicker: {
    placeholder: "Select a date",
  },
  errors: {
    network: "Couldn't reach the server. Check your connection.",
    generic: "Something went wrong. Please try again.",
  },
  frequency: {
    daily: "Daily",
    weekly: "Weekly",
    biweekly: "Semi-monthly",
    monthly: "Monthly",
  },
} satisfies typeof es;
