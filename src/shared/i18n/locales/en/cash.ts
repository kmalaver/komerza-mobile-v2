import type es from "../es/cash";

export default {
  closed: {
    noCashTitle: "Sorry",
    noCash: "You don't have an open cash box. Please contact your administrator.",
    openTitle: "Cash box closed",
    openMessage: "You haven't opened today's cash box yet. Open it to start working.",
    open: "Open cash box",
    understood: "Got it",
  },
  opening: {
    title: "Opening the cash box",
    message: "Downloading the cash box and the loans…",
  },
  close: {
    title: "Close cash box",
    message: "Once closed, today's transactions leave the device.",
    confirm: "Close cash box",
    pendingChanges: "Some changes haven't been uploaded. Connect and wait for them to upload before closing the cash box.",
  },
  closing: {
    title: "Closing the cash box",
    message: "Waiting for the server to confirm…",
  },
} satisfies typeof es;
