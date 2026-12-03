import type es from "../es/settings";

export default {
  more: {
    myProfile: "My profile",
    logout: "Log out",
  },
  help: {
    contact: "Contact us",
  },
  about: {
    version: "Version",
    unit: "Unit",
  },
  profile: {
    personalData: "Personal details",
    document: "ID number",
    phone: "Mobile",
    email: "Email",
    changePassword: "Change password",
  },
  changePassword: {
    hint: "Enter your current password and set a new one",
    current: "Current password",
    new: "New password",
    confirm: "Confirm password",
    continue: "Continue",
    submit: "Change password",
    currentRequired: "The current password is required.",
    newRequired: "The new password is required.",
    confirmRequired: "Confirm the password.",
    length: "It must have 4 digits.",
    wrongCurrent: "The current password is incorrect.",
    mismatch: "The passwords don't match.",
    sameAsCurrent: "The new password can't be the same as the current one.",
    failed: "Couldn't update the password. Try again.",
    done: "Your password has been updated.",
  },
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
