CREATE TABLE "picks" (
	"user_id" text NOT NULL,
	"track_id" text NOT NULL,
	"artists" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "picks_user_id_position_pk" PRIMARY KEY("user_id","position")
);
--> statement-breakpoint
CREATE TABLE "reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"track_id" text NOT NULL,
	"user_id" text NOT NULL,
	"emoji" text NOT NULL,
	"at_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "song_of_day" (
	"day" text PRIMARY KEY NOT NULL,
	"track_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_anonymous" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "picks" ADD CONSTRAINT "picks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reactions" ADD CONSTRAINT "reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "picks_track" ON "picks" USING btree ("track_id");--> statement-breakpoint
CREATE INDEX "reactions_track" ON "reactions" USING btree ("track_id","at_ms");--> statement-breakpoint
CREATE INDEX "reactions_user_time" ON "reactions" USING btree ("user_id","created_at");