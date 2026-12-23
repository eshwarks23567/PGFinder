import { eq } from "drizzle-orm";
import type { Db } from "./index";
import { pg, review, room, techPark, user } from "./schema";

type NewPark = typeof techPark.$inferInsert;
// Coordinates are approximate (park gate or campus centre); check them before a park goes live, since the 10 km radius uses them.
// Coordinates from OpenStreetMap (Nominatim, Dec 2026): the campus, or the middle of the area for Phase 1/2 and EPIP.
// Global Village is mapped as Sattva Global City now; the old name is kept because people still search for it.
const PARKS: NewPark[] = [
  { name: "Infosys Electronic City", cluster: "Electronic City", lat: 12.8424, lng: 77.6614, status: "live" },
  { name: "Wipro Electronic City", cluster: "Electronic City", lat: 12.839, lng: 77.6589, status: "live" },
  { name: "Electronic City Phase 1", cluster: "Electronic City", lat: 12.8497, lng: 77.665, status: "live" },
  { name: "Electronic City Phase 2", cluster: "Electronic City", lat: 12.842, lng: 77.6747, status: "live" },
  { name: "RMZ Ecospace (Outer Ring Road)", cluster: "Outer Ring Road", lat: 12.9241, lng: 77.6811, status: "coming_soon" },
  { name: "Embassy Tech Village", cluster: "Outer Ring Road", lat: 12.9307, lng: 77.6914, status: "coming_soon" },
  { name: "Prestige Tech Park", cluster: "Outer Ring Road", lat: 12.9423, lng: 77.6936, status: "coming_soon" },
  { name: "Cessna Business Park", cluster: "Outer Ring Road", lat: 12.9345, lng: 77.6951, status: "coming_soon" },
  { name: "Embassy GolfLinks", cluster: "Outer Ring Road", lat: 12.9534, lng: 77.6443, status: "coming_soon" },
  { name: "ITPL Whitefield", cluster: "Whitefield", lat: 12.9846, lng: 77.7377, status: "coming_soon" },
  { name: "Brigade Tech Gardens", cluster: "Whitefield", lat: 12.9638, lng: 77.7201, status: "coming_soon" },
  { name: "EPIP Zone", cluster: "Whitefield", lat: 12.9782, lng: 77.7246, status: "coming_soon" },
  { name: "Bagmane Tech Park", cluster: "CV Raman Nagar", lat: 12.9788, lng: 77.6589, status: "coming_soon" },
  { name: "Manyata Tech Park", cluster: "North Bengaluru", lat: 13.0483, lng: 77.6211, status: "coming_soon" },
  { name: "Kirloskar Business Park", cluster: "North Bengaluru", lat: 13.0517, lng: 77.5953, status: "coming_soon" },
  { name: "Global Village Tech Park", cluster: "Mysore Road", lat: 12.92, lng: 77.5004, status: "coming_soon" },
];

/** Adds parks missing by name and keeps every park's area label current. Never changes status or coordinates of an existing park. */
async function seedParks(db: Db) {
  const existing = new Map((await db.select({ id: techPark.id, name: techPark.name }).from(techPark)).map((p) => [p.name, p.id]));
  const missing = PARKS.filter((p) => !existing.has(p.name));
  if (missing.length) await db.insert(techPark).values(missing);
  for (const p of PARKS) {
    const id = existing.get(p.name);
    if (id) await db.update(techPark).set({ cluster: p.cluster }).where(eq(techPark.id, id));
  }
}

// Local/dev sample data only. PG names are clearly fake; parks are real places.
export async function seed(db: Db): Promise<void> {
  const fresh = !(await db.select({ id: techPark.id }).from(techPark).limit(1)).length;
  // Parks are real places, so a real database gets them too; the sample PGs, users and reviews below never go there.
  await seedParks(db);
  if (!fresh || process.env.DATABASE_URL) return;

  const day = 86_400_000;
  const ago = (d: number) => new Date(Date.now() - d * day);
  const pgs = await db.insert(pg).values([
    { name: "Sample PG 1", address: "Neeladri Road, Electronic City Phase 1", lat: 12.8472, lng: 77.6668, gender: "male", deposit: 10000, noticeDays: 30, rules: "Gate closes 11 pm. No smoking inside.", food: "Breakfast and dinner, veg and non-veg on weekends", ownerPhone: "919800000001", phonePublic: true, verifiedAt: ago(5), onlineRating: 4.1, onlineCount: 87, onlineCheckedAt: ago(5), onlineSummary: "Food praised for variety; a few complaints about slow Wi-Fi repairs." },
    { name: "Sample PG 2", address: "Doddathoguru, Electronic City Phase 1", lat: 12.8398, lng: 77.6611, gender: "female", deposit: 15000, noticeDays: 30, rules: "Visitors till 8 pm. Biometric entry.", food: "Three meals, veg only", ownerPhone: "919800000002", phonePublic: true, verifiedAt: ago(12) },
    { name: "Sample PG 3", address: "Velankani Drive, Electronic City Phase 1", lat: 12.8521, lng: 77.6633, gender: "any", deposit: 20000, noticeDays: 45, rules: "No curfew. Separate floors by gender.", food: "Breakfast only", ownerPhone: "919800000003", phonePublic: false, verifiedAt: ago(30), onlineRating: 3.6, onlineCount: 41, onlineCheckedAt: ago(30), onlineSummary: "Clean rooms; several reviews mention deposit refunds taking over a month." },
    { name: "Sample PG 4", address: "Hosa Road, Electronic City Phase 2", lat: 12.8361, lng: 77.6852, gender: "male", deposit: 8000, noticeDays: 15, rules: "Gate closes 10:30 pm.", food: "Two meals", ownerPhone: "919800000004", phonePublic: false, verifiedAt: ago(2) },
    { name: "Sample PG 5", address: "Konappana Agrahara", lat: 12.8604, lng: 77.6572, gender: "female", deposit: 12000, noticeDays: 30, rules: "Visitors in lobby only.", food: "Three meals, veg and non-veg", ownerPhone: "919800000005", phonePublic: true, verifiedAt: ago(20), onlineRating: 4.4, onlineCount: 129, onlineCheckedAt: ago(20), onlineSummary: "Owners described as responsive; food called home-style." },
    { name: "Sample PG 6", address: "Hebbagodi", lat: 12.8323, lng: 77.6697, gender: "any", deposit: 5000, noticeDays: 15, rules: "No alcohol.", food: "No food; kitchen access", ownerPhone: "919800000006", phonePublic: false, verifiedAt: null },
    { name: "Sample PG 7", address: "Shikaripalya, Electronic City Phase 2", lat: 12.8293, lng: 77.6912, gender: "male", deposit: 6000, noticeDays: 30, rules: "Gate closes midnight.", food: "Breakfast and dinner", ownerPhone: "919800000007", phonePublic: false, verifiedAt: ago(60), onlineRating: 3.2, onlineCount: 18, onlineCheckedAt: ago(60), onlineSummary: "Cheap; water supply problems mentioned more than once." },
    { name: "Sample PG 8", address: "Beratena Agrahara", lat: 12.8679, lng: 77.6611, gender: "female", deposit: 18000, noticeDays: 30, rules: "Biometric entry. No overnight guests.", food: "Three meals, veg only", ownerPhone: "919800000008", phonePublic: false, verifiedAt: ago(1) },
  ]).returning({ id: pg.id });

  const rooms: [number, number, number, number][] = [
    [0, 2, 9000, 2], [0, 3, 7500, 4],
    [1, 1, 14000, 1], [1, 2, 10500, 3], [1, 3, 8500, 0],
    [2, 1, 16000, 2], [2, 2, 12000, 1],
    [3, 3, 6500, 5],
    [4, 2, 11000, 2], [4, 3, 9000, 3],
    [5, 1, 11000, 1], [5, 2, 7000, 2],
    [6, 2, 8000, 1], [6, 4, 5500, 6],
    [7, 1, 15000, 1], [7, 2, 11500, 2], [7, 3, 9500, 1],
  ];
  await db.insert(room).values(rooms.map(([i, sharing, rent, vacancies]) => ({ pgId: pgs[i].id, sharing, rent, vacancies })));

  await db.insert(user).values([
    { id: "sample1@example.com", email: "sample1@example.com", name: "Asha K" },
    { id: "sample2@example.com", email: "sample2@example.com", name: "Rahul M" },
  ]);
  await db.insert(review).values([
    { pgId: pgs[0].id, userId: "sample1@example.com", food: 4, cleanliness: 4, safety: 5, depositReturned: true, text: "Sample review: food is decent, rooms cleaned twice a week, gate staff are strict.", status: "approved" },
    { pgId: pgs[0].id, userId: "sample2@example.com", food: 3, cleanliness: 4, safety: 4, depositReturned: null, text: "Sample review: good location, can walk to Infosys gate in ten minutes.", status: "approved" },
    { pgId: pgs[1].id, userId: "sample1@example.com", food: 5, cleanliness: 5, safety: 5, depositReturned: true, text: "Sample review: very safe, warden is helpful, food is home-style.", status: "approved" },
  ]);
}
