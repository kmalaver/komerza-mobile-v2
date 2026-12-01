import type es from "../es/common";

export default {
  actions: {
    save: "Save",
    cancel: "Cancel",
    done: "Done",
    clear: "Clear",
    search: "Search",
    accept: "OK",
    close: "Close",
    back: "Back",
    showPassword: "Show password",
    hidePassword: "Hide password",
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
    requiresConnection: "You need an internet connection for this.",
  },
  crash: {
    title: "Something went wrong",
    message: "This screen couldn't be shown. Try again; if it keeps happening, close and reopen the app.",
    retry: "Try again",
  },
  frequency: {
    daily: "Daily",
    weekly: "Weekly",
    biweekly: "Semi-monthly",
    monthly: "Monthly",
  },
} satisfies typeof es;
