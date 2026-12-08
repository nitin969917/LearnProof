-- Store structured AI study analysis per exam attempt for instant reload without regenerating
ALTER TABLE "exam_attempts" ADD COLUMN IF NOT EXISTS "aiAnalysis" JSONB;
