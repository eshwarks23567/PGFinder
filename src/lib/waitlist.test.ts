import { beforeAll, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { techPark, waitlist } from "@/db/schema";
import { joinWaitlist } from "./waitlist";

let soon: number, live: number;
beforeAll(async () => {
  const db = await getDb();
  await seed(db);
  const parks = await db.select().from(techPark);
  soon = parks.find((p) => p.name === "ITPL Whitefield")!.id;
  live = parks.find((p) => p.name === "Infosys Electronic City")!.id;
});

const join = (contact: string, techParkId = soon, ip = "ip-a") => joinWaitlist({ contact, techParkId, consent: true }, ip);

test("accepts an email and a phone number", async () => {
  expect(await join("Asha@Example.com")).toEqual({ ok: true });
  expect(await join("+91 98450 12345")).toEqual({ ok: true });
  const rows = await (await getDb()).select().from(waitlist).where(eq(waitlist.techParkId, soon));
  expect(rows.map((r) => r.contact).sort()).toEqual(["919845012345", "asha@example.com"]);
});

test("rejects something that is neither", async () => {
  expect(await join("hello")).toEqual({ error: "Enter an email address or a 10-digit mobile number." });
});

test("joining twice is fine and stores one row", async () => {
  expect(await join("asha@example.com")).toEqual({ ok: true });
  const rows = await (await getDb()).select().from(waitlist).where(eq(waitlist.contact, "asha@example.com"));
  expect(rows).toHaveLength(1);
});

test("any park takes sign-ups, even one that already has PGs", async () => {
  expect(await join("b@example.com", live)).toEqual({ ok: true });
});

test("consent is required", async () => {
  expect(await joinWaitlist({ contact: "c@example.com", techParkId: soon, consent: false as true }, "ip-c"))
    .toEqual({ error: "Tick the box to agree to be contacted." });
});

test("a sixth sign-up from one IP in 10 minutes is refused", async () => {
  for (const n of [1, 2, 3, 4, 5]) expect(await join(`u${n}@example.com`, soon, "ip-z")).toEqual({ ok: true });
  expect(await join("u6@example.com", soon, "ip-z")).toEqual({ error: "Too many sign-ups. Try again in a few minutes." });
});
