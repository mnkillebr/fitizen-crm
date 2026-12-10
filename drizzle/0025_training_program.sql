CREATE TYPE "public"."TrainingProgramStatus" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."TrainingProgramGenerationMode" AS ENUM('fresh', 'continue');--> statement-breakpoint
CREATE TYPE "public"."TrainingExperienceBand" AS ENUM('returning', 'intermediate', 'advanced');--> statement-breakpoint
CREATE TABLE "MemberTrainingPrefs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"memberId" uuid NOT NULL,
	"frequency" integer DEFAULT 3 NOT NULL,
	"sessionMinutes" integer DEFAULT 60 NOT NULL,
	"splitKey" text DEFAULT 'push_pull_legs' NOT NULL,
	"sport" text,
	"emphasisMuscleGroup" "ExerciseMuscleGroup",
	"weeklyCardioMinutes" integer DEFAULT 60 NOT NULL,
	"experienceBand" "TrainingExperienceBand" DEFAULT 'intermediate' NOT NULL,
	"preferredWeekdays" integer[] DEFAULT '{}' NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	CONSTRAINT "MemberTrainingPrefs_memberId_unique" UNIQUE("memberId")
);--> statement-breakpoint
CREATE TABLE "TrainingProgram" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coachId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"startDate" timestamp(3) NOT NULL,
	"weeks" integer DEFAULT 4 NOT NULL,
	"status" "TrainingProgramStatus" DEFAULT 'draft' NOT NULL,
	"generationMode" "TrainingProgramGenerationMode" DEFAULT 'fresh' NOT NULL,
	"priorProgramId" uuid,
	"questionnaire" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"draftPayload" jsonb,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);--> statement-breakpoint
CREATE TABLE "TrainingProgramWorkout" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"programId" uuid NOT NULL,
	"workoutId" uuid NOT NULL,
	"weekIndex" integer NOT NULL,
	"dayIndex" integer NOT NULL
);--> statement-breakpoint
ALTER TABLE "MemberTrainingPrefs" ADD CONSTRAINT "MemberTrainingPrefs_memberId_User_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TrainingProgram" ADD CONSTRAINT "TrainingProgram_coachId_User_id_fk" FOREIGN KEY ("coachId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TrainingProgram" ADD CONSTRAINT "TrainingProgram_memberId_User_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TrainingProgramWorkout" ADD CONSTRAINT "TrainingProgramWorkout_programId_TrainingProgram_id_fk" FOREIGN KEY ("programId") REFERENCES "public"."TrainingProgram"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TrainingProgramWorkout" ADD CONSTRAINT "TrainingProgramWorkout_workoutId_Workout_id_fk" FOREIGN KEY ("workoutId") REFERENCES "public"."Workout"("id") ON DELETE cascade ON UPDATE cascade;
