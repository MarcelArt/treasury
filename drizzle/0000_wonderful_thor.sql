CREATE TABLE "gold_prices" (
	"id" serial PRIMARY KEY NOT NULL,
	"retrieved_at" timestamp with time zone NOT NULL,
	"sources" text[] NOT NULL,
	"buy" jsonb NOT NULL,
	"buy_back" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "gold_prices_retrieved_at_idx" ON "gold_prices" USING btree ("retrieved_at" DESC NULLS LAST);