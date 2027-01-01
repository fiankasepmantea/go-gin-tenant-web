import type { Metadata } from "next";
import { OperatorView } from "@/features/operator/OperatorView";

export const metadata: Metadata = { title: "Operator" };

export default function OperatorPage() {
  return <OperatorView />;
}
