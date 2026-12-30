ALTER TABLE "ProgressionTrack" ADD COLUMN IF NOT EXISTS "minExperienceBand" "TrainingExperienceBand" DEFAULT 'beginner' NOT NULL;
