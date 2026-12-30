// One-time codes (OTP): channels and small helpers shared by the forms. Safe to import from client code.
import type { FieldDetail } from "./types";

export const OTP_CHANNELS = ["email", "whatsapp"] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

export function isOtpChannel(v: unknown): v is OtpChannel {
  return typeof v === "string" && (OTP_CHANNELS as readonly string[]).includes(v);
}

// A code is 6 digits. People paste it with spaces or a dash ("123 456"), so those are dropped.
export function cleanCode(s: string): string {
  return s.replace(/\D/g, "").slice(0, 6);
}

// The API says "a code is needed" (or the one given is wrong) with a validation error on the field "code".
export function isCodeError(details: FieldDetail[]): boolean {
  return details.some((d) => d.field === "code");
}
