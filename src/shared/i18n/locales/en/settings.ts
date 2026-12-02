import type es from "../es/settings";

export default {
  language: {
    title: "Language",
    system: "Phone language",
    systemHint: "Uses the language set on the phone.",
  },
  haptics: {
    title: "Vibration",
    label: "Vibrate while using the app",
    hint: "When you pick an option, save, or something fails.",
  },
} satisfies typeof es;
