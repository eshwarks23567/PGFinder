import { expect, test } from "vitest";
import { normalizeIndianPhone } from "./phone";

test.each(["+91 98450 12345", "098450-12345", "9845012345", "91 9845012345"])("normalizes %s", (raw) => {
  expect(normalizeIndianPhone(raw)).toBe("919845012345");
});

test.each(["12345", "5845012345", "", "abc"])("rejects %s", (raw) => {
  expect(normalizeIndianPhone(raw)).toBeNull();
});
