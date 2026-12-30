CREATE TABLE "place_search" (
	"query" text PRIMARY KEY NOT NULL,
	"results" jsonb NOT NULL,
	"fetchedAt" timestamp with time zone DEFAULT now() NOT NULL
);
