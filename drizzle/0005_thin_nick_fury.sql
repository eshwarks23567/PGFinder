CREATE TABLE "call_lead" (
	"osmId" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"phone" text,
	"status" text DEFAULT 'new' NOT NULL,
	"pgId" integer,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "call_lead" ADD CONSTRAINT "call_lead_pgId_pg_id_fk" FOREIGN KEY ("pgId") REFERENCES "public"."pg"("id") ON DELETE set null ON UPDATE no action;