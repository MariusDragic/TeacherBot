-- CreateTable
CREATE TABLE "VocabularyEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "french" TEXT NOT NULL,
    "english" TEXT NOT NULL,
    "acceptedVariants" TEXT NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TrainingSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "totalQuestions" INTEGER NOT NULL,
    "totalScore" REAL NOT NULL DEFAULT 0,
    "percentage" REAL NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "TrainingAnswer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sessionId" INTEGER NOT NULL,
    "vocabularyEntryId" INTEGER NOT NULL,
    "questionIndex" INTEGER NOT NULL,
    "promptFrench" TEXT NOT NULL,
    "expectedEnglish" TEXT NOT NULL,
    "userAnswer" TEXT NOT NULL,
    "score" REAL NOT NULL,
    "verdict" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "matchedTarget" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrainingAnswer_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TrainingSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TrainingAnswer_vocabularyEntryId_fkey" FOREIGN KEY ("vocabularyEntryId") REFERENCES "VocabularyEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "sessionSize" INTEGER NOT NULL DEFAULT 15,
    "useSemanticGrading" BOOLEAN NOT NULL DEFAULT true,
    "showAcceptedVariants" BOOLEAN NOT NULL DEFAULT true,
    "gradingStrictness" TEXT NOT NULL DEFAULT 'balanced',
    "mistralModel" TEXT NOT NULL DEFAULT 'mistral-small-latest'
);

-- CreateIndex
CREATE UNIQUE INDEX "VocabularyEntry_french_english_key" ON "VocabularyEntry"("french", "english");
