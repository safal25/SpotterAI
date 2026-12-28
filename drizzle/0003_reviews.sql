CREATE TABLE "reviews" (
	"workout_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"effort" text,
	"sore" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"elsewhere" boolean DEFAULT false NOT NULL,
	"red_flag" boolean DEFAULT false NOT NULL,
	"note" text NOT NULL,
	"suggestions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"picked_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reviews_by_user" ON "reviews" USING btree ("user_id","created_at");