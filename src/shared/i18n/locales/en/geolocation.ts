import type es from "../es/geolocation";

export default {
  explainTitle: "Location of operations",
  explainMessage:
    "Your organization records where loans and collections happen. Komerza uses your location only while you use the app.",
  continue: "Continue",
  notNow: "Not now",
  blockedTitle: "Your location is needed",
  retry: "Try again",
  searching: "Searching…",
  openSettings: "Open settings",
  enableLocation: "Turn on location",
  reason: {
    denied: "Komerza isn't allowed to use your location.",
    services_off: "The phone's location is turned off.",
    unavailable: "Couldn't get your location.",
    error: "Something went wrong getting your location.",
    low_accuracy: "The location isn't precise enough.",
    mocked: "The location looks simulated.",
  },
  consequence: {
    sale: "Without it you can't register the loan.",
    presale: "Without it you can't submit the loan application.",
    payment: "Without it you can't register the payment.",
    unpayment: "Without it you can't register the missed payment.",
  },
  chip: {
    searching: "Finding location…",
    ready: "Location ready",
    accuracy: (meters: number) => `Location ±${meters} m`,
    required: (text: string) => `${text} · required`,
  },
} satisfies typeof es;
