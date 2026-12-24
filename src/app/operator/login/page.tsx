import type { Metadata } from "next";
import { OperatorLogin } from "@/components/OperatorLogin";

export const metadata: Metadata = { title: "Operator" };

export default function OperatorLoginPage() {
  return <OperatorLogin />;
}
