-- Exam portal tables only. Existing learning, quiz, and certificate tables are not changed.

CREATE TABLE "exam_boards" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "skin" TEXT NOT NULL,
    "languages" TEXT NOT NULL DEFAULT 'en',
    CONSTRAINT "exam_boards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_subjects" (
    "id" SERIAL NOT NULL,
    "boardId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "exam_subjects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_chapters" (
    "id" SERIAL NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "exam_chapters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_questions" (
    "id" SERIAL NOT NULL,
    "sourceKey" TEXT,
    "boardId" INTEGER NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "chapterId" INTEGER,
    "correctOptionKey" TEXT NOT NULL,
    "year" INTEGER,
    CONSTRAINT "exam_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_question_locales" (
    "id" SERIAL NOT NULL,
    "questionId" INTEGER NOT NULL,
    "lang" TEXT NOT NULL,
    "stem" TEXT NOT NULL,
    "options" TEXT NOT NULL,
    "solution" TEXT,
    CONSTRAINT "exam_question_locales_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_papers" (
    "id" SERIAL NOT NULL,
    "boardId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'FULL_MOCK',
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "durationSeconds" INTEGER NOT NULL,
    "sectionLock" TEXT NOT NULL DEFAULT 'NONE',
    "practiceNote" TEXT,
    "publishedAt" TIMESTAMP(3),
    CONSTRAINT "exam_papers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_sections" (
    "id" SERIAL NOT NULL,
    "paperId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "subjectId" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "marksPerCorrect" DOUBLE PRECISION NOT NULL DEFAULT 4,
    "negativePerWrong" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "groupKey" TEXT,
    "groupOrder" INTEGER NOT NULL DEFAULT 0,
    "groupDurationSeconds" INTEGER,
    CONSTRAINT "exam_sections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_paper_items" (
    "id" SERIAL NOT NULL,
    "paperId" INTEGER NOT NULL,
    "sectionId" INTEGER NOT NULL,
    "questionId" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "exam_paper_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_attempts" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "boardId" INTEGER NOT NULL,
    "paperId" INTEGER,
    "mode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "language" TEXT NOT NULL DEFAULT 'en',
    "sectionLock" TEXT NOT NULL DEFAULT 'NONE',
    "practiceNote" TEXT,
    "durationSeconds" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "activeGroupKey" TEXT,
    "activeGroupOrder" INTEGER NOT NULL DEFAULT 0,
    "groupExpiresAt" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "maxScore" DOUBLE PRECISION,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "unansweredCount" INTEGER NOT NULL DEFAULT 0,
    "negativeLost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tabSwitches" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_attempt_items" (
    "id" SERIAL NOT NULL,
    "attemptId" INTEGER NOT NULL,
    "questionId" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "sectionName" TEXT NOT NULL,
    "sectionOrder" INTEGER NOT NULL DEFAULT 0,
    "groupKey" TEXT,
    "groupOrder" INTEGER NOT NULL DEFAULT 0,
    "groupDurationSeconds" INTEGER,
    "marksPerCorrect" DOUBLE PRECISION NOT NULL,
    "negativePerWrong" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "exam_attempt_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_responses" (
    "id" SERIAL NOT NULL,
    "attemptId" INTEGER NOT NULL,
    "questionId" INTEGER NOT NULL,
    "selectedKey" TEXT,
    "markedForReview" BOOLEAN NOT NULL DEFAULT false,
    "visited" BOOLEAN NOT NULL DEFAULT false,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "exam_responses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_mistakes" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "questionId" INTEGER NOT NULL,
    "lastWrongAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "exam_mistakes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_staff" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    CONSTRAINT "exam_staff_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "exam_profiles" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "targetBoardCode" TEXT,
    "targetYear" INTEGER,
    "dreamColleges" TEXT,
    CONSTRAINT "exam_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "exam_boards_code_key" ON "exam_boards"("code");
CREATE UNIQUE INDEX "exam_subjects_boardId_code_key" ON "exam_subjects"("boardId", "code");
CREATE UNIQUE INDEX "exam_chapters_subjectId_name_key" ON "exam_chapters"("subjectId", "name");
CREATE UNIQUE INDEX "exam_questions_sourceKey_key" ON "exam_questions"("sourceKey");
CREATE INDEX "exam_questions_boardId_subjectId_chapterId_idx" ON "exam_questions"("boardId", "subjectId", "chapterId");
CREATE UNIQUE INDEX "exam_question_locales_questionId_lang_key" ON "exam_question_locales"("questionId", "lang");
CREATE UNIQUE INDEX "exam_papers_boardId_title_key" ON "exam_papers"("boardId", "title");
CREATE UNIQUE INDEX "exam_paper_items_paperId_questionId_key" ON "exam_paper_items"("paperId", "questionId");
CREATE INDEX "exam_attempts_userId_startedAt_idx" ON "exam_attempts"("userId", "startedAt");
CREATE INDEX "exam_attempts_status_idx" ON "exam_attempts"("status");
CREATE UNIQUE INDEX "exam_attempt_items_attemptId_questionId_key" ON "exam_attempt_items"("attemptId", "questionId");
CREATE INDEX "exam_attempt_items_attemptId_sortOrder_idx" ON "exam_attempt_items"("attemptId", "sortOrder");
CREATE UNIQUE INDEX "exam_responses_attemptId_questionId_key" ON "exam_responses"("attemptId", "questionId");
CREATE UNIQUE INDEX "exam_mistakes_userId_questionId_key" ON "exam_mistakes"("userId", "questionId");
CREATE INDEX "exam_mistakes_userId_resolved_idx" ON "exam_mistakes"("userId", "resolved");
CREATE UNIQUE INDEX "exam_staff_userId_key" ON "exam_staff"("userId");
CREATE UNIQUE INDEX "exam_profiles_userId_key" ON "exam_profiles"("userId");

ALTER TABLE "exam_subjects" ADD CONSTRAINT "exam_subjects_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "exam_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_chapters" ADD CONSTRAINT "exam_chapters_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "exam_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "exam_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "exam_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "exam_chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "exam_question_locales" ADD CONSTRAINT "exam_question_locales_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_papers" ADD CONSTRAINT "exam_papers_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "exam_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_sections" ADD CONSTRAINT "exam_sections_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "exam_papers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_paper_items" ADD CONSTRAINT "exam_paper_items_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "exam_papers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_paper_items" ADD CONSTRAINT "exam_paper_items_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "exam_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_paper_items" ADD CONSTRAINT "exam_paper_items_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "exam_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "exam_papers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "exam_attempt_items" ADD CONSTRAINT "exam_attempt_items_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_attempt_items" ADD CONSTRAINT "exam_attempt_items_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_responses" ADD CONSTRAINT "exam_responses_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_responses" ADD CONSTRAINT "exam_responses_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_mistakes" ADD CONSTRAINT "exam_mistakes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_mistakes" ADD CONSTRAINT "exam_mistakes_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_staff" ADD CONSTRAINT "exam_staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_profiles" ADD CONSTRAINT "exam_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
