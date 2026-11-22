// components/tasks/TaskList.tsx — the "Up next" list
"use client";

import { useState, useTransition, useCallback } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { createTask, updateTask, deleteTask } from "@/actions/tasks";
import type { TaskData as Task } from "@/types";
import { cn } from "@/lib/utils";

interface TaskListProps {
  tasks: Task[];
  activeTaskId: string | null;
  onSelectTask: (taskId: string | null) => void;
  onTasksChange: (updater: (tasks: Task[]) => Task[]) => void;
}

const ESTIMATES = [1, 2, 3, 4, 5, 6, 8];

function AddTaskForm({
  onAdd,
  pending,
}: {
  onAdd: (title: string, estimated: number) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [estimated, setEstimated] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title.trim(), estimated);
    setTitle("");
    setEstimated(1);
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-2.5 border-t border-base-300 text-sm font-medium text-muted transition-colors hover:text-base-content"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        Add task
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-base-300 pt-4">
      <div>
        <label htmlFor="new-task-title" className="mb-1.5 block text-xs font-medium text-muted">
          Task name
        </label>
        <input
          id="new-task-title"
          autoFocus
          type="text"
          placeholder="e.g. Write the project brief"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input h-11 w-full rounded-xl border-base-300 bg-base-200 text-sm"
          maxLength={200}
        />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-muted">Estimated pomodoros</legend>
        <div className="flex flex-wrap gap-1.5">
          {ESTIMATES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setEstimated(n)}
              aria-pressed={estimated === n}
              className={cn(
                "h-11 w-11 rounded-lg text-sm font-semibold transition-colors",
                estimated === n
                  ? "bg-primary text-primary-content"
                  : "border border-base-300 bg-base-200 text-muted hover:text-base-content",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" disabled={pending || !title.trim()} className="btn btn-primary h-11 rounded-xl">
          Add task
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost h-11 rounded-xl">
          Cancel
        </button>
      </div>
    </form>
  );
}

function TaskItem({
  task,
  isActive,
  onSelect,
  onComplete,
  onDelete,
}: {
  task: Task;
  isActive: boolean;
  onSelect: () => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="group border-t border-base-300 first:border-t-0">
      <div
        className={cn(
          "-mx-2 flex min-h-12 items-center rounded-lg px-1 transition-colors",
          isActive ? "bg-neutral" : "hover:bg-base-300/30",
        )}
      >
        <button
          type="button"
          onClick={onComplete}
          title="Mark as done"
          aria-label={`Mark ${task.title} as done`}
          className="group/check inline-flex h-11 w-11 shrink-0 items-center justify-center"
        >
          {/* Original small size. On hover the circle outlines in blue and a
              blue tick appears, readable on both the navy and the white theme. */}
          <span
            className={cn(
              "flex h-3.5 w-3.5 items-center justify-center rounded-full border-[1.5px] transition-colors",
              isActive
                ? "border-signal bg-signal"
                : "border-muted group-hover/check:border-signal-text group-focus-visible/check:border-signal-text",
            )}
          >
            <Check
              strokeWidth={3.5}
              className={cn(
                "h-2.5 w-2.5 opacity-0 transition-opacity group-hover/check:opacity-100 group-focus-visible/check:opacity-100",
                isActive ? "text-primary-content" : "text-signal-text",
              )}
              aria-hidden="true"
            />
          </span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            onSelect();
            // After a mouse click, release focus so Space starts the timer
            // (keyboard users keep focus where they are).
            if (e.detail > 0) e.currentTarget.blur();
          }}
          aria-pressed={isActive}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left text-sm font-medium"
        >
          <span className="min-w-0 flex-1 truncate">{task.title}</span>
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
            {task.completedPomodoros}/{task.estimatedPomodoros}
          </span>
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${task.title}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-muted transition-colors hover:text-error"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export function TaskList({
  tasks,
  activeTaskId,
  onSelectTask,
  onTasksChange,
}: TaskListProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (work: () => Promise<void>) => {
      setError(null);
      startTransition(async () => {
        try {
          await work();
        } catch (e) {
          setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
        }
      });
    },
    [],
  );

  const handleAdd = useCallback(
    (title: string, estimatedPomodoros: number) =>
      run(async () => {
        const newTask = await createTask({ title, estimatedPomodoros });
        onTasksChange((current) => [newTask, ...current]);
        onSelectTask(newTask.id);
      }),
    [onSelectTask, onTasksChange, run],
  );

  const handleComplete = useCallback(
    (taskId: string) =>
      run(async () => {
        await updateTask(taskId, { completed: true });
        onTasksChange((current) => current.filter((t) => t.id !== taskId));
        if (activeTaskId === taskId) onSelectTask(null);
      }),
    [activeTaskId, onSelectTask, onTasksChange, run],
  );

  const handleDelete = useCallback(
    (taskId: string) =>
      run(async () => {
        await deleteTask(taskId);
        onTasksChange((current) => current.filter((t) => t.id !== taskId));
        if (activeTaskId === taskId) onSelectTask(null);
      }),
    [activeTaskId, onSelectTask, onTasksChange, run],
  );

  return (
    <section aria-labelledby="up-next-heading">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 id="up-next-heading" className="text-sm font-semibold">
          Up next
        </h2>
        <span className="text-xs text-muted">
          {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {tasks.length === 0 && (
        <p className="border-t border-base-300 py-4 text-sm text-muted">
          Nothing queued. Add a task to start your first pomodoro.
        </p>
      )}

      <ul className="m-0 list-none p-0">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            isActive={activeTaskId === task.id}
            onSelect={() => onSelectTask(task.id)}
            onComplete={() => handleComplete(task.id)}
            onDelete={() => handleDelete(task.id)}
          />
        ))}
      </ul>

      <AddTaskForm onAdd={handleAdd} pending={pending} />

      {error && (
        <p role="alert" className="mt-2 text-sm text-error">
          {error}
        </p>
      )}
    </section>
  );
}
