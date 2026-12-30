import {
  boolean, customType, date, doublePrecision, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, unique,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });
const now = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const techPark = pgTable("tech_park", {
  id: serial().primaryKey(),
  name: text().notNull(),
  cluster: text().notNull(),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
});

export const pg = pgTable("pg", {
  id: serial().primaryKey(),
  name: text().notNull(),
  address: text().notNull(),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  gender: text({ enum: ["male", "female", "any"] }).notNull(),
  deposit: integer().notNull(),
  noticeDays: integer().notNull(),
  rules: text().notNull().default(""),
  food: text().notNull().default(""),
  ownerPhone: text().notNull(),
  phonePublic: boolean().notNull().default(false),
  verifiedAt: timestamp({ withTimezone: true }),
  createdAt: now(),
  googlePlaceId: text(),
  onlineRating: doublePrecision(),
  onlineCount: integer(),
  onlineCheckedAt: timestamp({ withTimezone: true }),
  onlineSummary: text(),
  // Where the listing came from; owner listings remember who sent them (cleared if that account is deleted).
  source: text({ enum: ["admin", "owner", "import"] }).notNull().default("admin"),
  submittedBy: text().references(() => user.id, { onDelete: "set null" }),
});

export const room = pgTable("room", {
  id: serial().primaryKey(),
  pgId: integer().notNull().references(() => pg.id, { onDelete: "cascade" }),
  sharing: integer().notNull(),
  rent: integer().notNull(),
  vacancies: integer().notNull().default(0),
});

export const photo = pgTable("photo", {
  id: serial().primaryKey(),
  pgId: integer().notNull().references(() => pg.id, { onDelete: "cascade" }),
  mime: text().notNull(),
  data: bytea().notNull(),
});

export const commute = pgTable("commute", {
  pgId: integer().notNull().references(() => pg.id, { onDelete: "cascade" }),
  techParkId: integer().notNull().references(() => techPark.id, { onDelete: "cascade" }),
  slot: text({ enum: ["am", "pm"] }).notNull(),
  minutes: integer().notNull(),
  source: text({ enum: ["tomtom", "ors", "estimate"] }).notNull(),
  computedAt: now(),
}, (t) => [primaryKey({ columns: [t.pgId, t.techParkId, t.slot] })]);

export const user = pgTable("user", {
  id: text().primaryKey(), // lowercased email
  email: text().notNull(),
  name: text().notNull().default(""),
  createdAt: now(),
});

export const review = pgTable("review", {
  id: serial().primaryKey(),
  pgId: integer().notNull().references(() => pg.id, { onDelete: "cascade" }),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  food: integer().notNull(),
  cleanliness: integer().notNull(),
  safety: integer().notNull(),
  depositReturned: boolean(),
  text: text().notNull(),
  status: text({ enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  proofMime: text(),
  proof: bytea(),
  createdAt: now(),
}, (t) => [unique().on(t.pgId, t.userId)]);

export const waitlist = pgTable("waitlist", {
  id: serial().primaryKey(),
  contact: text().notNull(),
  techParkId: integer().notNull().references(() => techPark.id, { onDelete: "cascade" }),
  consentedAt: now(),
  ipHash: text().notNull(),
}, (t) => [unique().on(t.contact, t.techParkId)]);

export const lead = pgTable("lead", {
  id: serial().primaryKey(),
  pgId: integer().notNull().references(() => pg.id, { onDelete: "cascade" }),
  channel: text({ enum: ["call", "whatsapp"] }).notNull(),
  ipHash: text().notNull(),
  createdAt: now(),
});

export const visit = pgTable("visit", {
  day: date().notNull(),
  visitorId: text().notNull(),
}, (t) => [primaryKey({ columns: [t.day, t.visitorId] })]);

/** Counts by list position, for tuning the ranking: no visitor, IP or PG is stored (lib/rankStats.ts). */
export const rankStat = pgTable("rank_stat", {
  position: integer().primaryKey(),
  views: integer().notNull().default(0),
  opens: integer().notNull().default(0),
  contacts: integer().notNull().default(0),
});

/** Place-search answers from OpenStreetMap, by normalised query; reused for 30 days (lib/places.ts). Holds no visitor data. */
export const placeSearch = pgTable("place_search", {
  query: text().primaryKey(),
  results: jsonb().$type<{ label: string; lat: number; lng: number }[]>().notNull(),
  fetchedAt: now(),
});

/** Real PGs found on OpenStreetMap, for the admin to call; never shown publicly (lib/callLeads.ts). */
export const callLead = pgTable("call_lead", {
  osmId: text().primaryKey(),
  name: text().notNull(),
  address: text().notNull().default(""),
  area: text().notNull().default(""), // nearest OpenStreetMap neighbourhood
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  phone: text(),
  status: text({ enum: ["new", "added", "skipped"] }).notNull().default("new"),
  pgId: integer().references(() => pg.id, { onDelete: "set null" }),
  updatedAt: now(),
});
