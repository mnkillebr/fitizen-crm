CREATE TABLE "MemberTrackLevel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"memberId" uuid NOT NULL,
	"trackId" uuid NOT NULL,
	"currentLevel" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "MemberTrackLevel_memberId_trackId_unique" UNIQUE("memberId","trackId")
);
--> statement-breakpoint
ALTER TABLE "MemberTrackLevel" ADD CONSTRAINT "MemberTrackLevel_memberId_User_id_fk" FOREIGN KEY ("memberId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MemberTrackLevel" ADD CONSTRAINT "MemberTrackLevel_trackId_ProgressionTrack_id_fk" FOREIGN KEY ("trackId") REFERENCES "public"."ProgressionTrack"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "MemberTrackLevel_memberId_idx" ON "MemberTrackLevel" USING btree ("memberId");
