"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { createSession } from "@/actions/sessions";
import type { TimerMode, TimerState } from "@/types";
import type { UserSettings } from "@/types";
import { MIN_PARTIAL_SESSION_SECONDS } from "@/lib/timer-constants";
import { base64ToArrayBuffer, playFallbackChime } from "@/lib/audio";

interface TimerContextValue {
  state: TimerState;
  settings: UserSettings | null;
  setSettings: (s: UserSettings) => void;
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  setMode: (mode: TimerMode) => void;
}

interface ActiveTaskContextValue {
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
}

interface TimerActionsContextValue {
  setSettings: (s: UserSettings) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  setMode: (mode: TimerMode) => void;
}

const TimerStateContext = createContext<TimerState | null>(null);
const TimerSettingsContext = createContext<UserSettings | null>(null);
const ActiveTaskContext = createContext<ActiveTaskContextValue | null>(null);
const TimerActionsContext = createContext<TimerActionsContextValue | null>(null);
const KEEP_ALIVE_FREQUENCY_HZ = 55;
const KEEP_ALIVE_GAIN = 0.01;

export function useTimerContext() {
  const state = useContext(TimerStateContext);
  const settings = useContext(TimerSettingsContext);
  const activeTask = useContext(ActiveTaskContext);
  const actions = useContext(TimerActionsContext);

  if (!state || !activeTask || !actions) {
    throw new Error("useTimerContext must be used within TimerProvider");
  }

  return {
    state,
    settings,
    activeTaskId: activeTask.activeTaskId,
    setSettings: actions.setSettings,
    setActiveTaskId: activeTask.setActiveTaskId,
    start: actions.start,
    pause: actions.pause,
    resume: actions.resume,
    reset: actions.reset,
    skip: actions.skip,
    setMode: actions.setMode,
  } satisfies TimerContextValue;
}

export function useActiveTask() {
  const ctx = useContext(ActiveTaskContext);
  if (!ctx) {
    throw new Error("useActiveTask must be used within TimerProvider");
  }
  return ctx;
}

function newRunId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function modeToSeconds(mode: TimerMode, settings: UserSettings): number {
  switch (mode) {
    case "focus":
      return settings.focusDuration;
    case "short_break":
      return settings.shortBreakDuration;
    case "long_break":
      return settings.longBreakDuration;
  }
}

function modeToSessionType(mode: TimerMode) {
  switch (mode) {
    case "focus":
      return "FOCUS" as const;
    case "short_break":
      return "SHORT_BREAK" as const;
    case "long_break":
      return "LONG_BREAK" as const;
  }
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState<UserSettings | null>(null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [state, setState] = useState<TimerState>({
    mode: "focus",
    status: "idle",
    timeRemaining: 25 * 60,
    currentSessionId: null,
    completedPomodoros: 0,
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const elapsedRef = useRef(0);
  const runStartTimeRef = useRef<number | null>(null);
  const targetEndTimeRef = useRef<number | null>(null);
  const activeTaskIdRef = useRef<string | null>(null);
  const settingsRef = useRef<UserSettings | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const bellBufferRef = useRef<AudioBuffer | null>(null);
  const keepAliveRef = useRef<{
    oscillator: OscillatorNode;
    gain: GainNode;
  } | null>(null);
  const completingRef = useRef(false);
  // The run whose bell has already rung, so a save retry doesn't ring it again.
  const belledRunRef = useRef<string | null>(null);
  const partialPersistedRef = useRef(false);
  // One id per timer run (start -> complete/reset). Sent with every save so the
  // server records a run at most once, however many save paths fire.
  const runIdRef = useRef<string | null>(null);
  const stateRef = useRef<TimerState>(state);
  const handleCompleteRef = useRef<() => Promise<void>>(async () => {});

  // Keep refs in sync
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    activeTaskIdRef.current = activeTaskId;
  }, [activeTaskId]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const setSettings = useCallback((nextSettings: UserSettings) => {
    setSettingsState(nextSettings);
    setState((prev) => {
      if (prev.status !== "idle") return prev;
      return {
        ...prev,
        timeRemaining: modeToSeconds(prev.mode, nextSettings),
      };
    });
  }, []);

  // While a session runs, keep the AudioContext continuously "audible" with a
  // near-inaudible low tone. This stops Chrome from suspending the context
  // (which freezes the audio clock) and from throttling background timers, so
  // the completion bell rings on time even when the tab is hidden.
  const startKeepAlive = useCallback(() => {
    const ctx = audioContextRef.current;
    if (!ctx || keepAliveRef.current) return;
    if (!settingsRef.current?.soundEnabled) return;
    try {
      const oscillator = ctx.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = KEEP_ALIVE_FREQUENCY_HZ;
      const gain = ctx.createGain();
      gain.gain.value = KEEP_ALIVE_GAIN;
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      keepAliveRef.current = { oscillator, gain };
    } catch {}
  }, []);

  const stopKeepAlive = useCallback(() => {
    const keepAlive = keepAliveRef.current;
    if (!keepAlive) return;
    keepAliveRef.current = null;
    try {
      keepAlive.oscillator.stop();
      keepAlive.oscillator.disconnect();
      keepAlive.gain.disconnect();
    } catch {}
  }, []);

  // Play the bell immediately through the audio rendering thread. The keep-alive
  // keeps running until the bell has finished so Chrome never sees a silent gap
  // to suspend the context mid-playback.
  const playBell = useCallback(
    (volume: number) => {
      const ctx = audioContextRef.current;
      const buffer = bellBufferRef.current;
      const keepAlive = keepAliveRef.current;
      if (!ctx) {
        if (keepAlive) stopKeepAlive();
        return;
      }
      try {
        if (ctx.state === "suspended") {
          ctx.resume();
        }
        if (!buffer) {
          // The recording didn't load: ring a built-in chime rather than nothing.
          const last = playFallbackChime(ctx, volume);
          last.onended = () => {
            if (keepAliveRef.current === keepAlive) stopKeepAlive();
          };
          return;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(ctx.currentTime);
        source.onended = () => {
          // Only stop the keep-alive we started with; a newly auto-started
          // break session installs its own keep-alive that must survive.
          if (keepAliveRef.current === keepAlive) stopKeepAlive();
        };
      } catch {
        if (keepAliveRef.current === keepAlive) stopKeepAlive();
      }
    },
    [stopKeepAlive],
  );

  // Create/resume the AudioContext and decode the bell within a user gesture.
  // A context resumed inside the Start click is allowed to keep producing
  // sound after the tab is backgrounded.
  const ensureAudio = useCallback(async () => {
    try {
      if (!settingsRef.current?.soundEnabled) return;
      if (!audioContextRef.current) {
        const Ctx =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioContextRef.current = new Ctx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (!bellBufferRef.current) {
        // Embedded in the bundle (not fetched), so a download manager can't
        // intercept it. See lib/bell-sound-data.ts.
        const { BELL_MP3_BASE64 } = await import("@/lib/bell-sound-data");
        bellBufferRef.current = await ctx.decodeAudioData(base64ToArrayBuffer(BELL_MP3_BASE64));
        // The first session may already be running while the bell decoded.
        if (targetEndTimeRef.current) startKeepAlive();
      }
    } catch (e) {
      // Don't fail silently: playBell will use the built-in chime instead.
      console.warn("Couldn't load the bell sound; using the built-in chime.", e);
    }
  }, [startKeepAlive]);

  const stopInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const clearTimer = useCallback(() => {
    stopInterval();
    stopKeepAlive();
  }, [stopInterval, stopKeepAlive]);

  const saveSession = useCallback(
    async (
      mode: TimerMode,
      completed: boolean,
      duration: number,
      clientId: string | null,
    ) => {
      try {
        await createSession({
          type: modeToSessionType(mode),
          duration,
          completed,
          taskId: activeTaskIdRef.current ?? undefined,
          clientId: clientId ?? undefined,
        });
        return true;
      } catch (e) {
        console.error("Failed to save session", e);
        return false;
      }
    },
    [],
  );

  const getElapsedSeconds = useCallback(() => {
    const activeRunSeconds = runStartTimeRef.current
      ? (Date.now() - runStartTimeRef.current) / 1000
      : 0;
    return Math.floor(elapsedRef.current + activeRunSeconds);
  }, []);

  // The one place a cut-short run is saved (reset, skip, mode switch, tab
  // close). `partialPersistedRef` + the run id make repeat calls harmless.
  const persistPartial = useCallback(
    (via: "action" | "beacon") => {
      if (partialPersistedRef.current) return;
      const { mode, status } = stateRef.current;
      if (status !== "running" && status !== "paused") return;

      const duration = getElapsedSeconds();
      if (duration < MIN_PARTIAL_SESSION_SECONDS) return;
      partialPersistedRef.current = true;

      const clientId = runIdRef.current;
      if (via === "beacon") {
        const payload = JSON.stringify({
          type: modeToSessionType(mode),
          duration,
          completed: false,
          taskId: activeTaskIdRef.current ?? undefined,
          clientId: clientId ?? undefined,
        });
        if (navigator.sendBeacon?.("/api/sessions/partial", payload)) return;
        partialPersistedRef.current = false;
        return;
      }
      void saveSession(mode, false, duration, clientId);
    },
    [getElapsedSeconds, saveSession],
  );

  const resetProgressRefs = useCallback(() => {
    partialPersistedRef.current = false;
    runIdRef.current = null;
    elapsedRef.current = 0;
    runStartTimeRef.current = null;
    targetEndTimeRef.current = null;
  }, []);

  // Auto-start helper — derives remaining time from the wall clock
  const startInterval = useCallback((durationSeconds: number) => {
    clearTimer();
    if (!runIdRef.current) runIdRef.current = newRunId();
    runStartTimeRef.current = Date.now();
    targetEndTimeRef.current = Date.now() + durationSeconds * 1000;
    startKeepAlive();
    intervalRef.current = setInterval(() => {
      if (!targetEndTimeRef.current) return;

      const nextTimeRemaining = Math.max(
        0,
        Math.ceil((targetEndTimeRef.current - Date.now()) / 1000),
      );

      setState((prev) => {
        if (prev.timeRemaining === nextTimeRemaining) {
          return prev;
        }
        return { ...prev, timeRemaining: nextTimeRemaining };
      });

      // Completion is driven by the tick, not by an effect watching state.
      if (nextTimeRemaining === 0) void handleCompleteRef.current();
    }, 250);
  }, [clearTimer, startKeepAlive]);

  const handleComplete = useCallback(
    async () => {
      if (completingRef.current) return;
      const { mode, completedPomodoros } = stateRef.current;
      completingRef.current = true;
      // Stop ticking but leave the keep-alive running so the AudioContext stays
      // audible (and unsuspended) while the session is saved and the bell plays.
      stopInterval();
      const s = settingsRef.current;
      if (!s) {
        completingRef.current = false;
        return;
      }

      const duration = modeToSeconds(mode, s);
      const runId = runIdRef.current;

      // Ring the moment the timer hits zero: the sound must not depend on how
      // long the save takes (or whether it succeeds).
      if (s.soundEnabled && belledRunRef.current !== runId) {
        belledRunRef.current = runId;
        playBell(s.soundVolume / 100);
      }

      // Retrying is safe: the run id makes the save idempotent on the server.
      let saved = await saveSession(mode, true, duration, runId);
      for (let attempt = 1; !saved && attempt <= 2; attempt++) {
        await new Promise((r) => setTimeout(r, attempt * 1000));
        saved = await saveSession(mode, true, duration, runId);
      }
      if (!saved) {
        // Do not advance to the next timer as though this session was recorded.
        // Keeping the completed timer visible makes a failed write recoverable
        // instead of silently losing a full focus session.
        setState((prev) => ({ ...prev, status: "completed" }));
        completingRef.current = false;
        return;
      }
      resetProgressRefs();
      window.dispatchEvent(new Event("pomodoro-session-saved"));

      if (mode === "focus") {
        const newCount = completedPomodoros + 1;
        const shouldLongBreak = newCount % s.longBreakInterval === 0;
        const nextMode: TimerMode = shouldLongBreak
          ? "long_break"
          : "short_break";
        const nextTime = modeToSeconds(nextMode, s);

        setState({
          mode: nextMode,
          status: s.autoStartBreaks ? "running" : "idle",
          timeRemaining: nextTime,
          currentSessionId: null,
          completedPomodoros: newCount,
        });

        // Auto-start break
        if (s.autoStartBreaks) {
          startInterval(nextTime);
        }
      } else {
        // Break done — back to focus
        const nextTime = modeToSeconds("focus", s);
        setState({
          mode: "focus",
          status: s.autoStartFocus ? "running" : "idle",
          timeRemaining: nextTime,
          currentSessionId: null,
          completedPomodoros,
        });

        if (s.autoStartFocus) {
          startInterval(nextTime);
        }
      }
      completingRef.current = false;
    },
    [playBell, resetProgressRefs, saveSession, startInterval, stopInterval],
  );

  useEffect(() => {
    handleCompleteRef.current = handleComplete;
  }, [handleComplete]);

  // Cleanup on unmount
  useEffect(() => () => clearTimer(), [clearTimer]);

  useEffect(() => {
    const handlePageHide = () => persistPartial("beacon");

    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [persistPartial]);

  // Safety net: if Chrome suspended the AudioContext while the tab was hidden,
  // resume it the moment the tab becomes visible again.
  useEffect(() => {
    const handleVisibility = () => {
      const ctx = audioContextRef.current;
      if (!document.hidden && ctx && ctx.state === "suspended") {
        ctx.resume();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const start = useCallback(() => {
    // A finished run whose save failed: retry the save instead of starting over.
    if (stateRef.current.status === "completed") {
      void handleCompleteRef.current();
      return;
    }
    void ensureAudio();
    resetProgressRefs();
    setState((prev) => ({ ...prev, status: "running" }));
    startInterval(stateRef.current.timeRemaining);
  }, [ensureAudio, resetProgressRefs, startInterval]);

  const pause = useCallback(() => {
    clearTimer();
    if (runStartTimeRef.current) {
      elapsedRef.current += (Date.now() - runStartTimeRef.current) / 1000;
      runStartTimeRef.current = null;
      targetEndTimeRef.current = null;
    }
    setState((prev) => ({ ...prev, status: "paused" }));
  }, [clearTimer]);

  const resume = useCallback(() => {
    setState((prev) => ({ ...prev, status: "running" }));
    startInterval(stateRef.current.timeRemaining);
  }, [startInterval]);

  const reset = useCallback(() => {
    clearTimer();
    persistPartial("action");
    const s = settingsRef.current;
    const mode = stateRef.current.mode;
    resetProgressRefs();
    setState((prev) => ({
      ...prev,
      status: "idle",
      timeRemaining: s ? modeToSeconds(mode, s) : prev.timeRemaining,
    }));
  }, [clearTimer, persistPartial, resetProgressRefs]);

  const skip = useCallback(() => {
    clearTimer();
    const s = settingsRef.current;
    if (!s) return;
    persistPartial("action");
    resetProgressRefs();
    const nextMode: TimerMode =
      stateRef.current.mode === "focus" ? "short_break" : "focus";
    setState((prev) => ({
      ...prev,
      mode: nextMode,
      status: "idle",
      timeRemaining: modeToSeconds(nextMode, s),
    }));
  }, [clearTimer, persistPartial, resetProgressRefs]);

  const setMode = useCallback(
    (mode: TimerMode) => {
      clearTimer();
      persistPartial("action");
      const s = settingsRef.current;
      resetProgressRefs();
      setState((prev) => ({
        ...prev,
        mode,
        status: "idle",
        timeRemaining: s ? modeToSeconds(mode, s) : prev.timeRemaining,
      }));
    },
    [clearTimer, persistPartial, resetProgressRefs],
  );

  const activeTaskValue = useMemo(
    () => ({ activeTaskId, setActiveTaskId }),
    [activeTaskId],
  );
  const actionsValue = useMemo(
    () => ({ setSettings, start, pause, resume, reset, skip, setMode }),
    [setSettings, start, pause, resume, reset, skip, setMode],
  );

  return (
    <TimerStateContext.Provider value={state}>
      <TimerSettingsContext.Provider value={settings}>
        <ActiveTaskContext.Provider value={activeTaskValue}>
          <TimerActionsContext.Provider value={actionsValue}>
            {children}
          </TimerActionsContext.Provider>
        </ActiveTaskContext.Provider>
      </TimerSettingsContext.Provider>
    </TimerStateContext.Provider>
  );
}
