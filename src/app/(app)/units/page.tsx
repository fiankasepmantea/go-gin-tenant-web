import type { Metadata } from "next";
import { UnitsView } from "@/components/UnitsView";

export const metadata: Metadata = { title: "Units" };

export default function UnitsPage() {
  return <UnitsView />;
}
