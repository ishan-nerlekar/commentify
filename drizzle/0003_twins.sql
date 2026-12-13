CREATE TABLE "waves" (
	"from_user" text NOT NULL,
	"to_user" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waves_from_user_to_user_pk" PRIMARY KEY("from_user","to_user")
);
--> statement-breakpoint
ALTER TABLE "picks" ADD COLUMN "at_ms" integer;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_from_user_user_id_fk" FOREIGN KEY ("from_user") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waves" ADD CONSTRAINT "waves_to_user_user_id_fk" FOREIGN KEY ("to_user") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "waves_to" ON "waves" USING btree ("to_user");