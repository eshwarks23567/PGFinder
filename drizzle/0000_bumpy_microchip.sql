CREATE TABLE "commute" (
	"pgId" integer NOT NULL,
	"techParkId" integer NOT NULL,
	"slot" text NOT NULL,
	"minutes" integer NOT NULL,
	"source" text NOT NULL,
	"computedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commute_pgId_techParkId_slot_pk" PRIMARY KEY("pgId","techParkId","slot")
);
--> statement-breakpoint
CREATE TABLE "lead" (
	"id" serial PRIMARY KEY NOT NULL,
	"pgId" integer NOT NULL,
	"channel" text NOT NULL,
	"ipHash" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pg" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"gender" text NOT NULL,
	"deposit" integer NOT NULL,
	"noticeDays" integer NOT NULL,
	"rules" text DEFAULT '' NOT NULL,
	"food" text DEFAULT '' NOT NULL,
	"ownerPhone" text NOT NULL,
	"phonePublic" boolean DEFAULT false NOT NULL,
	"verifiedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"googlePlaceId" text,
	"onlineRating" double precision,
	"onlineCount" integer,
	"onlineCheckedAt" timestamp with time zone,
	"onlineSummary" text
);
--> statement-breakpoint
CREATE TABLE "photo" (
	"id" serial PRIMARY KEY NOT NULL,
	"pgId" integer NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review" (
	"id" serial PRIMARY KEY NOT NULL,
	"pgId" integer NOT NULL,
	"userId" text NOT NULL,
	"food" integer NOT NULL,
	"cleanliness" integer NOT NULL,
	"safety" integer NOT NULL,
	"depositReturned" boolean,
	"text" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"proofMime" text,
	"proof" "bytea",
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_pgId_userId_unique" UNIQUE("pgId","userId")
);
--> statement-breakpoint
CREATE TABLE "room" (
	"id" serial PRIMARY KEY NOT NULL,
	"pgId" integer NOT NULL,
	"sharing" integer NOT NULL,
	"rent" integer NOT NULL,
	"vacancies" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tech_park" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"cluster" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visit" (
	"day" date NOT NULL,
	"visitorId" text NOT NULL,
	CONSTRAINT "visit_day_visitorId_pk" PRIMARY KEY("day","visitorId")
);
--> statement-breakpoint
CREATE TABLE "waitlist" (
	"id" serial PRIMARY KEY NOT NULL,
	"contact" text NOT NULL,
	"techParkId" integer NOT NULL,
	"consentedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"ipHash" text NOT NULL,
	CONSTRAINT "waitlist_contact_techParkId_unique" UNIQUE("contact","techParkId")
);
--> statement-breakpoint
ALTER TABLE "commute" ADD CONSTRAINT "commute_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commute" ADD CONSTRAINT "commute_techParkId_tech_park_id_fk" FOREIGN KEY ("techParkId") REFERENCES "public"."tech_park"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room" ADD CONSTRAINT "room_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_techParkId_tech_park_id_fk" FOREIGN KEY ("techParkId") REFERENCES "public"."tech_park"("id") ON DELETE cascade ON UPDATE no action;