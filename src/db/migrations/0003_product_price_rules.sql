ALTER TABLE "product" DROP CONSTRAINT "product_selling_price_non_negative";--> statement-breakpoint
ALTER TABLE "product" DROP CONSTRAINT "product_mrp_non_negative";--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_selling_price_min_one" CHECK ("product"."selling_price" >= 1);--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_mrp_not_below_price" CHECK ("product"."mrp" is null or "product"."mrp" >= "product"."selling_price");