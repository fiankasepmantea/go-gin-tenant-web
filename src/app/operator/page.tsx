import type { Metadata } from "next";
import { OperatorView } from "@/components/OperatorView";

export const metadata: Metadata = { title: "Operator" };

export default function OperatorPage() {
  return <OperatorView />;
}
