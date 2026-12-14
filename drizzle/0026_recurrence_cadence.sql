CREATE TYPE "public"."ProgramRecurrenceCadence" AS ENUM('weekly', 'biweekly');--> statement-breakpoint
ALTER TABLE "MemberTrainingPrefs" ADD COLUMN "recurrenceCadence" "ProgramRecurrenceCadence" DEFAULT 'biweekly' NOT NULL;--> statement-breakpoint
ALTER TABLE "MemberTrainingPrefs" DROP COLUMN IF EXISTS "emphasisMuscleGroup";
