/** A task as the UI sees it. `completedPomodoros` is derived from sessions on read. */
export interface TaskData {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  completed: boolean;
  deletedAt: Date | null;
  order: number;
  estimatedPomodoros: number;
  completedPomodoros: number;
  createdAt: Date;
  updatedAt: Date;
}
