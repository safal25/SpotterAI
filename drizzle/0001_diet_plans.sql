CREATE TABLE "diet_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "diet_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"status" text NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "diet_prefs" jsonb;--> statement-breakpoint
ALTER TABLE "diet_messages" ADD CONSTRAINT "diet_messages_plan_id_diet_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."diet_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diet_plans" ADD CONSTRAINT "diet_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messages_by_diet_plan" ON "diet_messages" USING btree ("plan_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "one_diet_draft_per_user" ON "diet_plans" USING btree ("user_id") WHERE "diet_plans"."status" = 'draft';--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_diet_per_user" ON "diet_plans" USING btree ("user_id") WHERE "diet_plans"."status" = 'active';