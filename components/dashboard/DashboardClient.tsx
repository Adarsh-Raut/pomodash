"use client";

import { useEffect, useRef, useState } from "react";
import { useActiveTask } from "@/components/providers/TimerProvider";
import { TimerCard } from "@/components/timer/TimerCard";
import { WeekBars } from "./WeekBars";
import { TaskList } from "@/components/tasks/TaskList";
import { getDashboardSummary, type DashboardSummary } from "@/actions/sessions";
import { formatDuration } from "@/lib/utils";
import type { UserSettings } from "@/types";
import type { TaskData as Task } from "@/types";

interface DashboardClientProps {
  settings: UserSettings;
  initialTasks: Task[];
  summary: DashboardSummary;
}

const ACTIVE_TASK_KEY = "pomodash:activeTaskId";

export function DashboardClient({
  settings,
  initialTasks,
  summary: initialSummary,
}: DashboardClientProps) {
  const { activeTaskId, setActiveTaskId } = useActiveTask();
  const [tasks, setTasks] = useState(initialTasks);
  const [summary, setSummary] = useState(initialSummary);
  const hasRestoredActiveTaskRef = useRef(false);
  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? null;

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  useEffect(() => {
    setSummary(initialSummary);
  }, [initialSummary]);

  useEffect(() => {
    const refreshSessionData = async () => {
      try {
        setSummary(await getDashboardSummary());
        // completed-pomodoro counts on tasks change too
        const { getTasks } = await import("@/actions/tasks");
        setTasks(await getTasks());
      } catch {}
    };

    window.addEventListener("pomodoro-session-saved", refreshSessionData);
    return () =>
      window.removeEventListener("pomodoro-session-saved", refreshSessionData);
  }, []);

  useEffect(() => {
    if (hasRestoredActiveTaskRef.current) return;

    const saved = localStorage.getItem(ACTIVE_TASK_KEY);
    if (saved && tasks.some((t) => t.id === saved)) {
      setActiveTaskId(saved);
    }

    hasRestoredActiveTaskRef.current = true;
  }, [tasks, setActiveTaskId]);

  useEffect(() => {
    if (activeTaskId && !tasks.some((task) => task.id === activeTaskId)) {
      setActiveTaskId(null);
    }
  }, [activeTaskId, setActiveTaskId, tasks]);

  useEffect(() => {
    if (activeTaskId) {
      localStorage.setItem(ACTIVE_TASK_KEY, activeTaskId);
    } else {
      localStorage.removeItem(ACTIVE_TASK_KEY);
    }
  }, [activeTaskId]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col xl:flex-row">
      <h1 className="sr-only">Timer</h1>
      <section
        aria-label="Timer"
        className="flex min-w-0 flex-1 items-center justify-center px-4 py-10 sm:px-8"
      >
        <TimerCard
          settings={settings}
          activeTaskId={activeTaskId}
          activeTaskTitle={activeTask?.title}
        />
      </section>

      <aside
        aria-label="Tasks and progress"
        className="flex w-full shrink-0 flex-col gap-8 border-t border-base-300 p-6 xl:w-80 xl:border-l xl:border-t-0"
      >
        <TaskList
          tasks={tasks}
          activeTaskId={activeTaskId}
          onSelectTask={setActiveTaskId}
          onTasksChange={(updater) => setTasks((current) => updater(current))}
        />
        <WeekBars week={summary.week} />
        <dl className="m-0 grid grid-cols-2 border-t border-base-300">
          <div className="py-4 pr-4">
            <dd className="m-0 text-2xl font-medium tracking-tight text-signal-text">
              {formatDuration(summary.todayFocusSeconds)}
            </dd>
            <dt className="text-xs text-muted">Focused today</dt>
          </div>
          <div className="border-l border-base-300 py-4 pl-4">
            <dd className="m-0 text-2xl font-medium tracking-tight">
              {summary.streak} {summary.streak === 1 ? "day" : "days"}
            </dd>
            <dt className="text-xs text-muted">Streak</dt>
          </div>
        </dl>
      </aside>
    </div>
  );
}
