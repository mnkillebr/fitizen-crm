CREATE TYPE "public"."SessionLocation" AS ENUM('in_person', 'phone', 'video_call');--> statement-breakpoint
ALTER TYPE "public"."ExerciseEquipment" ADD VALUE 'dowel';--> statement-breakpoint
ALTER TYPE "public"."ExerciseEquipment" ADD VALUE 'plate';--> statement-breakpoint
ALTER TYPE "public"."WorkoutBlockType" ADD VALUE 'straight_set';--> statement-breakpoint
ALTER TYPE "public"."WorkoutStyle" ADD VALUE 'corrective_protocol';--> statement-breakpoint
CREATE TABLE "AvailabilityDay" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scheduleId" uuid NOT NULL,
	"dayOfWeek" integer NOT NULL,
	"isAvailable" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AvailabilitySchedule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coachId" uuid NOT NULL,
	"name" text NOT NULL,
	"timeZone" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AvailabilitySlot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dayId" uuid NOT NULL,
	"startMinute" integer NOT NULL,
	"endMinute" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "BlockedTime" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coachId" uuid NOT NULL,
	"title" text,
	"allDay" boolean DEFAULT false NOT NULL,
	"startsAt" timestamp (3) with time zone NOT NULL,
	"endsAt" timestamp (3) with time zone NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CalendarSession" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coachId" uuid NOT NULL,
	"memberId" uuid NOT NULL,
	"sessionTypeId" uuid,
	"workoutId" uuid,
	"title" text NOT NULL,
	"description" text,
	"durationMinutes" integer NOT NULL,
	"location" "SessionLocation" NOT NULL,
	"address" text,
	"meetingUrl" text,
	"startsAt" timestamp (3) with time zone NOT NULL,
	"endsAt" timestamp (3) with time zone NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "SessionType" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coachId" uuid NOT NULL,
	"name" text NOT NULL,
	"durationMinutes" integer NOT NULL,
	"location" "SessionLocation" NOT NULL,
	"address" text,
	"meetingUrl" text,
	"description" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "timeZone" text;--> statement-breakpoint
ALTER TABLE "AvailabilityDay" ADD CONSTRAINT "AvailabilityDay_scheduleId_AvailabilitySchedule_id_fk" FOREIGN KEY ("scheduleId") REFERENCES "public"."AvailabilitySchedule"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AvailabilitySchedule" ADD CONSTRAINT "AvailabilitySchedule_coachId_User_id_fk" FOREIGN KEY ("coachId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AvailabilitySlot" ADD CONSTRAINT "AvailabilitySlot_dayId_AvailabilityDay_id_fk" FOREIGN KEY ("dayId") REFERENCES "public"."AvailabilityDay"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "BlockedTime" ADD CONSTRAINT "BlockedTime_coachId_User_id_fk" FOREIGN KEY ("coachId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CalendarSession" ADD CONSTRAINT "CalendarSession_coachId_User_id_fk" FOREIGN KEY ("coachId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CalendarSession" ADD CONSTRAINT "CalendarSession_memberId_User_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CalendarSession" ADD CONSTRAINT "CalendarSession_sessionTypeId_SessionType_id_fk" FOREIGN KEY ("sessionTypeId") REFERENCES "public"."SessionType"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CalendarSession" ADD CONSTRAINT "CalendarSession_workoutId_Workout_id_fk" FOREIGN KEY ("workoutId") REFERENCES "public"."Workout"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "SessionType" ADD CONSTRAINT "SessionType_coachId_User_id_fk" FOREIGN KEY ("coachId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;