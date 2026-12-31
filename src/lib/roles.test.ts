import { expect, test } from "vitest";
import { verifiedSignIn } from "./roles";

test("a Google sign-in counts only when Google has verified the email", () => {
  expect(verifiedSignIn("google", true)).toBe(true);
  expect(verifiedSignIn("google", false)).toBe(false);
  expect(verifiedSignIn("google", undefined)).toBe(false);
  expect(verifiedSignIn("google", "true")).toBe(false); // only a real true
  expect(verifiedSignIn("dev", undefined)).toBe(true); // development-only sign-in has no Google profile
});
