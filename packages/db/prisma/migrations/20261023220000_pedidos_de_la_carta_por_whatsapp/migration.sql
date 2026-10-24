-- CreateTable
CREATE TABLE "CartDraft" (
    "id" TEXT NOT NULL,
    "localId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "usedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "CartDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CartDraft_localId_code_key" ON "CartDraft"("localId", "code");

-- AddForeignKey
ALTER TABLE "CartDraft" ADD CONSTRAINT "CartDraft_localId_fkey" FOREIGN KEY ("localId") REFERENCES "Local"("id") ON DELETE CASCADE ON UPDATE CASCADE;

