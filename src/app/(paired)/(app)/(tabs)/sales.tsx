import { PlaceholderScreen } from "@/components/placeholder-screen";
import { Link } from "expo-router";

export default function SalesScreen() {
  return (
    <PlaceholderScreen title="Sales">
      <Link href="/sales/new">New sale</Link>
      <Link href={{ pathname: "/sales/[id]", params: { id: "1" } }}>Sale 1</Link>
      <Link href={{ pathname: "/presales/[id]", params: { id: "1" } }}>Presale 1</Link>
      <Link href={{ pathname: "/customers/[id]", params: { id: "1" } }}>Customer 1</Link>
    </PlaceholderScreen>
  );
}
