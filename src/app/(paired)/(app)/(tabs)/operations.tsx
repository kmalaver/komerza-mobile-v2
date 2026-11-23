import { PlaceholderScreen } from "@/components/placeholder-screen";
import { Link } from "expo-router";

export default function OperationsScreen() {
  return (
    <PlaceholderScreen title="Operations">
      <Link href="/operations/new">New operation</Link>
      <Link href={{ pathname: "/operations/[id]/edit", params: { id: "1" } }}>Edit operation 1</Link>
    </PlaceholderScreen>
  );
}
