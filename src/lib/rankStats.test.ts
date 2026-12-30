import { expect, test } from "vitest";
import { rankStats, recordContact, recordOpen, recordViews } from "./rankStats";

test("views, opens and contacts are counted by list position", async () => {
  await recordViews(3);
  await recordViews(3);
  await recordOpen(2);
  await recordContact(2);
  expect(await rankStats()).toEqual([
    { position: 1, views: 2, opens: 0, contacts: 0 },
    { position: 2, views: 2, opens: 1, contacts: 1 },
    { position: 3, views: 2, opens: 0, contacts: 0 },
  ]);
});

test("positions and counts outside 1–50 are refused", async () => {
  await expect(recordOpen(0)).rejects.toThrow(RangeError);
  await expect(recordContact(51)).rejects.toThrow(RangeError);
  await expect(recordViews(51)).rejects.toThrow(RangeError);
  await expect(recordViews(1.5)).rejects.toThrow(RangeError);
});
