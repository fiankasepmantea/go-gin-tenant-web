import { describe, expect, it } from "vitest";
import { cleanCode, isCodeError, isOtpChannel } from "./otp";

describe("cleanCode", () => {
  it("keeps the digits only and at most six", () => {
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode(" 12-34-56 ")).toBe("123456");
    expect(cleanCode("1234567890")).toBe("123456");
    expect(cleanCode("abc")).toBe("");
  });
});

describe("isOtpChannel", () => {
  it("accepts email and whatsapp only", () => {
    expect(isOtpChannel("email")).toBe(true);
    expect(isOtpChannel("whatsapp")).toBe(true);
    for (const v of ["sms", "", undefined, 1, null]) expect(isOtpChannel(v), String(v)).toBe(false);
  });
});

describe("isCodeError", () => {
  it("finds the field code", () => {
    expect(isCodeError([{ field: "code", rule: "invalid" }])).toBe(true);
    expect(isCodeError([{ field: "new_password", rule: "min" }])).toBe(false);
    expect(isCodeError([])).toBe(false);
  });
});
