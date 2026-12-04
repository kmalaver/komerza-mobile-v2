import type es from "../es/geolocation";

export default {
  explainTitle: "Location of operations",
  explainMessage:
    "Your organization records where each loan is created and each payment is registered. Komerza uses your location only while you use the app, when the transaction is saved.\n\nYour phone will now ask you for the permission.",
  continue: "Continue",
  notNow: "Not now",
  blockedTitle: "Your location is needed",
  retry: "Try again",
  searching: "Getting location…",
  openSettings: "Open settings",
  enableLocation: "Turn on location",
  reason: {
    denied: "Komerza is not allowed to use your location. Allow it to continue.",
    services_off: "Your phone's location is off. Turn it on to continue.",
    unavailable:
      "Your location could not be found. If you are indoors, move closer to a window or step outside and try again.",
    error: "Your location could not be found. Try again.",
    low_accuracy: "Your location is not precise enough. Turn on high-accuracy location or step outside and try again.",
    mocked: "A simulated location was detected. Turn off fake location apps and try again.",
  },
  consequence: {
    sale: "Your organization requires the location to register loans.",
    presale: "Your organization requires the location to submit loan applications.",
    payment: "Your organization requires the location to register payments.",
    unpayment: "Your organization requires the location to register missed payments.",
  },
  chip: {
    searching: "Getting location…",
    ready: "Location ready",
    accuracy: (meters: number) => `Location ready · ±${meters} m`,
    lowAccuracy: (meters: number) => `Imprecise location · ±${meters} m`,
    failed: {
      denied: "No location permission",
      services_off: "Phone location is off",
      unavailable: "Location unavailable",
      error: "Location unavailable",
    },
    required: (text: string) => `${text} · required`,
  },
} satisfies typeof es;
