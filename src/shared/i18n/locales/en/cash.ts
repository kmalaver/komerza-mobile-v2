import type es from "../es/cash";

export default {
  closed: {
    title: "Cash box closed",
    message: "Open the cash box to start the day.",
    open: "Open cash box",
    askAdmin: "Ask the office to open the cash box. You'll get in as soon as it's open.",
    lock: "Lock",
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
