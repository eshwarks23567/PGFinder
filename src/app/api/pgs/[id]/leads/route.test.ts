import { beforeAll, expect, test, vi } from "vitest";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { pg } from "@/db/schema";
import { pgInput, savePg } from "@/lib/admin";
import { POST } from "./route";

vi.mock("@/lib/rankStats", () => ({ recordContact: vi.fn().mockRejectedValue(new Error("relation rank_stat does not exist")) }));

beforeAll(async () => { process.env.ADMIN_PHONE = "9876543210"; await seed(await getDb()); });

test("a contact still opens when counting its list position fails", async () => {
  const req = new Request("http://x/api/pgs/1/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: "call", pos: 1 }) });
  const res = await POST(req, { params: Promise.resolve({ id: "1" }) });
  expect(res.status).toBe(200);
  expect((await res.json()).url).toMatch(/^tel:\+/);
});

test("an owner's unchecked listing can't be contacted", async () => {
  const input = pgInput.parse({
    name: "Unchecked PG", address: "2 Road", lat: 12.845, lng: 77.665, gender: "any", deposit: 1, noticeDays: 30,
    ownerPhone: "9845012345", phonePublic: true, onlineRating: null, onlineCount: null, rooms: [{ sharing: 2, rent: 8000, vacancies: 1 }],
  });
  const id = await savePg(null, input, { source: "owner" });
  const req = new Request(`http://x/api/pgs/${id}/leads`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: "call" }) });
  expect((await POST(req, { params: Promise.resolve({ id: String(id) }) })).status).toBe(404);
  void pg;
});
