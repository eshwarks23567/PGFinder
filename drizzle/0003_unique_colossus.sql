ALTER TABLE "pg" ADD COLUMN "source" text DEFAULT 'admin' NOT NULL;--> statement-breakpoint
ALTER TABLE "pg" ADD COLUMN "submittedBy" text;--> statement-breakpoint
ALTER TABLE "pg" ADD CONSTRAINT "pg_submittedBy_user_id_fk" FOREIGN KEY ("submittedBy") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;