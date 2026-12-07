-- Additive table for user-defined or auto-detected video parts/chapters on long videos
CREATE TABLE IF NOT EXISTS "video_parts" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "videoId" INTEGER NOT NULL,
    "partIndex" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "startSeconds" INTEGER NOT NULL,
    "endSeconds" INTEGER NOT NULL,
    "watchProgress" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "lastPositionSeconds" INTEGER NOT NULL DEFAULT 0,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL DEFAULT 'custom',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_parts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "video_parts_userId_videoId_partIndex_idx" ON "video_parts"("userId", "videoId", "partIndex");
CREATE INDEX IF NOT EXISTS "video_parts_videoId_partIndex_idx" ON "video_parts"("videoId", "partIndex");

ALTER TABLE "video_parts"
    DROP CONSTRAINT IF EXISTS "video_parts_userId_fkey";
ALTER TABLE "video_parts"
    ADD CONSTRAINT "video_parts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "video_parts"
    DROP CONSTRAINT IF EXISTS "video_parts_videoId_fkey";
ALTER TABLE "video_parts"
    ADD CONSTRAINT "video_parts_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE;
