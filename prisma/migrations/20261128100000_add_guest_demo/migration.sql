ALTER TABLE "User"
  ALTER COLUMN "email" DROP NOT NULL,
  ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "guestExpiresAt" TIMESTAMP(3),
  ADD COLUMN "guestSignupKey" TEXT;

CREATE INDEX "User_isGuest_guestExpiresAt_idx" ON "User"("isGuest", "guestExpiresAt");
CREATE INDEX "User_isGuest_createdAt_idx" ON "User"("isGuest", "createdAt");
