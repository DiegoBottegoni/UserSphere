ALTER TYPE "PostType" ADD VALUE 'TRANSITO';

CREATE TABLE "ConversationClear" (
    "userId" TEXT NOT NULL,
    "otherUserId" TEXT NOT NULL,
    "clearedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationClear_pkey" PRIMARY KEY ("userId","otherUserId")
);

ALTER TABLE "ConversationClear" ADD CONSTRAINT "ConversationClear_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
