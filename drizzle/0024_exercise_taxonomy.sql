CREATE TYPE "public"."ExerciseMovementRole" AS ENUM('prep', 'power', 'strength', 'cardio');--> statement-breakpoint
CREATE TYPE "public"."ExerciseMovementPattern" AS ENUM('knee_dominant', 'hip_dominant', 'horizontal_press', 'vertical_press', 'horizontal_pull', 'vertical_pull', 'anti_extension', 'anti_rotation', 'anti_lateral_flexion', 'carry', 'motor_control', 'ladder', 'plyometric', 'mobility', 'arms', 'cardio', 'other');--> statement-breakpoint
ALTER TABLE "Exercise" ADD COLUMN "movementRole" "ExerciseMovementRole" DEFAULT 'strength' NOT NULL;--> statement-breakpoint
ALTER TABLE "Exercise" ADD COLUMN "movementPattern" "ExerciseMovementPattern" DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "Exercise" ADD COLUMN "isBaseline" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Exercise" ADD COLUMN "tags" text[] DEFAULT '{}' NOT NULL;
