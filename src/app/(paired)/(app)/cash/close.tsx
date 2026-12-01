import { CloseCashScreen } from "@/features/cash/close-cash-screen";

/** Closing the cash: once the row leaves the device, the guard in (paired)/_layout leaves the app. */
export default function CloseCashRoute() {
  return <CloseCashScreen />;
}
