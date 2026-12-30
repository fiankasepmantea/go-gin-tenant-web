import type { Metadata } from "next";
import { OperatorLogin } from "@/features/operator/OperatorLogin";

export const metadata: Metadata = { title: "Operator" };

export default function OperatorLoginPage() {
  return <OperatorLogin />;
}
