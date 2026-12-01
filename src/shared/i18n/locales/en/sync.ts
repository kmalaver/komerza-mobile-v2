import type es from "../es/sync";

export default {
  title: "Setting up the device",
  downloading: "Downloading the unit and cash box data…",
  connecting: "Connecting…",
  progress: (percent: string) => `${percent} downloaded`,
  offline: "No connection. The first download needs internet; it resumes on its own when you reconnect.",
  error: "The download ran into a problem. Retrying…",
} satisfies typeof es;
