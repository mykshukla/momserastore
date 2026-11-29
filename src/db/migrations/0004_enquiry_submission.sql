CREATE TYPE "public"."notification_status" AS ENUM('pending', 'sent', 'failed', 'not_configured');--> statement-breakpoint
CREATE TABLE "enquiry_counter" (
	"year" integer PRIMARY KEY NOT NULL,
	"last_number" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit_event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rate_limit_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"bucket" text NOT NULL,
	"key_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "enquiry" ADD COLUMN "notification_status" "notification_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiry" ADD COLUMN "notification_error" text;--> statement-breakpoint
ALTER TABLE "enquiry_item" ADD COLUMN "variant_id" integer;--> statement-breakpoint
ALTER TABLE "enquiry_item" ADD COLUMN "variant_label_snapshot" text;--> statement-breakpoint
CREATE INDEX "rate_limit_event_lookup_idx" ON "rate_limit_event" USING btree ("bucket","key_hash","created_at");--> statement-breakpoint
ALTER TABLE "enquiry_item" ADD CONSTRAINT "enquiry_item_variant_id_product_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "enquiry_notification_idx" ON "enquiry" USING btree ("notification_status");