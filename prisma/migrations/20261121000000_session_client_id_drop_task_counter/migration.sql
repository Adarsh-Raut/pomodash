
-- AlterTable
ALTER TABLE "PomodoroSession" ADD COLUMN     "clientId" TEXT;

-- AlterTable
ALTER TABLE "Task" DROP COLUMN "completedPomodoros";

-- CreateIndex
CREATE UNIQUE INDEX "PomodoroSession_clientId_key" ON "PomodoroSession"("clientId");

