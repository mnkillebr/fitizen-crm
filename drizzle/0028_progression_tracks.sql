CREATE TABLE "ProgressionTrack" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"movementPattern" "ExerciseMovementPattern" NOT NULL,
	"description" text,
	"isSystem" boolean DEFAULT false NOT NULL,
	"createdById" uuid,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "ProgressionTrack_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "ProgressionTrackExercise" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trackId" uuid NOT NULL,
	"exerciseId" uuid NOT NULL,
	"level" integer NOT NULL,
	CONSTRAINT "ProgressionTrackExercise_trackId_exerciseId_unique" UNIQUE("trackId","exerciseId"),
	CONSTRAINT "ProgressionTrackExercise_trackId_level_unique" UNIQUE("trackId","level")
);
--> statement-breakpoint
ALTER TABLE "ProgressionTrack" ADD CONSTRAINT "ProgressionTrack_createdById_User_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProgressionTrackExercise" ADD CONSTRAINT "ProgressionTrackExercise_trackId_ProgressionTrack_id_fk" FOREIGN KEY ("trackId") REFERENCES "public"."ProgressionTrack"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ProgressionTrackExercise" ADD CONSTRAINT "ProgressionTrackExercise_exerciseId_Exercise_id_fk" FOREIGN KEY ("exerciseId") REFERENCES "public"."Exercise"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "ProgressionTrackExercise_exerciseId_idx" ON "ProgressionTrackExercise" USING btree ("exerciseId");
