import type { Metadata } from "next";
import { UnitsView } from "@/features/units/UnitsView";

export const metadata: Metadata = { title: "Units" };

export default function UnitsPage() {
  return <UnitsView />;
}
