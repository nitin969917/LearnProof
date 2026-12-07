-- Additive migration for part-scoped personal notes and quizzes
ALTER TABLE "VideoNote"
    ADD COLUMN IF NOT EXISTS "partId" INTEGER,
    ADD COLUMN IF NOT EXISTS "scopeKey" TEXT NOT NULL DEFAULT 'full';

ALTER TABLE "VideoNote"
    DROP CONSTRAINT IF EXISTS "VideoNote_partId_fkey";
ALTER TABLE "VideoNote"
    ADD CONSTRAINT "VideoNote_partId_fkey" FOREIGN KEY ("partId") REFERENCES "video_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Drop old unique constraint/index on (userId, vid) and replace with (userId, vid, scopeKey)
DROP INDEX IF EXISTS "VideoNote_userId_vid_key";
ALTER TABLE "VideoNote" DROP CONSTRAINT IF EXISTS "VideoNote_userId_vid_key";

CREATE UNIQUE INDEX IF NOT EXISTS "VideoNote_userId_vid_scopeKey_key" ON "VideoNote"("userId", "vid", "scopeKey");
CREATE INDEX IF NOT EXISTS "VideoNote_partId_idx" ON "VideoNote"("partId");

ALTER TABLE "Quiz"
    ADD COLUMN IF NOT EXISTS "partId" INTEGER,
    ADD COLUMN IF NOT EXISTS "partTitle" TEXT;

ALTER TABLE "Quiz"
    DROP CONSTRAINT IF EXISTS "Quiz_partId_fkey";
ALTER TABLE "Quiz"
    ADD CONSTRAINT "Quiz_partId_fkey" FOREIGN KEY ("partId") REFERENCES "video_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Quiz_userId_videoId_partId_idx" ON "Quiz"("userId", "videoId", "partId");
