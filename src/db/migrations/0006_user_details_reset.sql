CREATE TABLE "password_reset" (
	"id" text PRIMARY KEY NOT NULL,
	"admin_user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "mobile" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "state" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "pincode" text;--> statement-breakpoint
ALTER TABLE "password_reset" ADD CONSTRAINT "password_reset_admin_user_id_admin_user_id_fk" FOREIGN KEY ("admin_user_id") REFERENCES "public"."admin_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "password_reset_user_idx" ON "password_reset" USING btree ("admin_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_user_email_idx" ON "admin_user" USING btree ("email");