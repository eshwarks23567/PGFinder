import { beforeAll, expect, test, vi } from "vitest";
import { getDb } from "@/db";
import { seed } from "@/db/seed";
import { POST } from "./route";

vi.mock("@/lib/rankStats", () => ({ recordContact: vi.fn().mockRejectedValue(new Error("relation rank_stat does not exist")) }));

beforeAll(async () => { process.env.ADMIN_PHONE = "9876543210"; await seed(await getDb()); });

test("a contact still opens when counting its list position fails", async () => {
  const req = new Request("http://x/api/pgs/1/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: "call", pos: 1 }) });
  const res = await POST(req, { params: Promise.resolve({ id: "1" }) });
  expect(res.status).toBe(200);
  expect((await res.json()).url).toMatch(/^tel:\+/);
});
