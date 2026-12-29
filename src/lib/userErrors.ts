import { ApiError } from "./api";
import type { MessageKey } from "@/i18n/messages";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

// The text of an error of a change to a user. Two refusals deserve a sentence of their own: a position that only one
// person per unit may hold (409 position_taken), and a level, group or unit that is not below the own level (403).
export function userChangeError(err: unknown, t: T, fallback: (err: unknown) => string, positionName?: string | null): string {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.code === "position_taken") return t("users.positionTaken", { name: positionName ?? "" });
    if (err.status === 403 && err.code === "forbidden") return t("users.levelRefused");
  }
  return fallback(err);
}
