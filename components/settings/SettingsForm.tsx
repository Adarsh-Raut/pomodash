// components/settings/SettingsForm.tsx
"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { updateSettings } from "@/actions/settings";
import type { UserSettings } from "@/types";
import { cn } from "@/lib/utils";

interface SettingsFormProps {
  settings: UserSettings;
}

/** A labelled number field. `scale` converts the stored value (e.g. seconds) to the shown unit. */
function NumberField({
  label,
  value,
  scale = 1,
  min,
  max,
  unit,
  hint,
  onCommit,
}: {
  label: string;
  value: number;
  scale?: number;
  min: number;
  max: number;
  unit: string;
  hint?: string;
  onCommit: (next: number) => void;
}) {
  const id = useId();
  const shown = Math.round(value / scale);
  const [raw, setRaw] = useState(String(shown));

  useEffect(() => {
    setRaw(String(shown));
  }, [shown]);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={raw}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => setRaw(e.target.value)}
          onBlur={() => {
            const next = Math.min(max, Math.max(min, Number(raw) || min));
            setRaw(String(next));
            onCommit(next * scale);
          }}
          className="input h-11 w-24 rounded-xl border-base-300 bg-base-200 text-center font-mono text-base"
        />
        <span className="text-sm text-muted">{unit}</span>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-base-300 first:border-t-0">
      <span className="text-sm font-medium">{label}</span>
      <input
        type="checkbox"
        role="switch"
        className="toggle toggle-primary"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-base-300 bg-base-100 p-6">
      <h2 className="mb-5 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function SettingsForm({ settings }: SettingsFormProps) {
  const [values, setValues] = useState(settings);
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const volumeId = useId();

  useEffect(() => {
    setValues(settings);
  }, [settings]);

  const handleSave = () => {
    setError(null);
    startTransition(async () => {
      try {
        await updateSettings({
          focusDuration: values.focusDuration,
          shortBreakDuration: values.shortBreakDuration,
          longBreakDuration: values.longBreakDuration,
          longBreakInterval: values.longBreakInterval,
          autoStartBreaks: values.autoStartBreaks,
          autoStartFocus: values.autoStartFocus,
          soundEnabled: values.soundEnabled,
          soundVolume: values.soundVolume,
          dailyGoal: values.dailyGoal,
        });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save your settings. Try again.");
      }
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Timer durations">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <NumberField
            label="Focus"
            value={values.focusDuration}
            scale={60}
            min={1}
            max={120}
            unit="minutes"
            hint="25 is the classic length"
            onCommit={(v) => setValues((s) => ({ ...s, focusDuration: v }))}
          />
          <NumberField
            label="Short break"
            value={values.shortBreakDuration}
            scale={60}
            min={1}
            max={30}
            unit="minutes"
            hint="3–10 recommended"
            onCommit={(v) => setValues((s) => ({ ...s, shortBreakDuration: v }))}
          />
          <NumberField
            label="Long break"
            value={values.longBreakDuration}
            scale={60}
            min={1}
            max={60}
            unit="minutes"
            hint="15–30 recommended"
            onCommit={(v) => setValues((s) => ({ ...s, longBreakDuration: v }))}
          />
          <NumberField
            label="Long break every"
            value={values.longBreakInterval}
            min={2}
            max={10}
            unit="pomodoros"
            hint="Default 4"
            onCommit={(v) => setValues((s) => ({ ...s, longBreakInterval: v }))}
          />
          <NumberField
            label="Daily goal"
            value={values.dailyGoal}
            min={1}
            max={20}
            unit="pomodoros"
            hint="Shown as progress in the sidebar"
            onCommit={(v) => setValues((s) => ({ ...s, dailyGoal: v }))}
          />
        </div>
      </Section>

      <Section title="Behaviour">
        <div>
          <Toggle
            label="Auto-start breaks"
            checked={values.autoStartBreaks}
            onChange={(v) => setValues((s) => ({ ...s, autoStartBreaks: v }))}
          />
          <Toggle
            label="Auto-start focus sessions"
            checked={values.autoStartFocus}
            onChange={(v) => setValues((s) => ({ ...s, autoStartFocus: v }))}
          />
          <Toggle
            label="Sound notifications"
            checked={values.soundEnabled}
            onChange={(v) => setValues((s) => ({ ...s, soundEnabled: v }))}
          />
        </div>

        {values.soundEnabled && (
          <div className="mt-4 border-t border-base-300 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor={volumeId} className="text-sm font-medium">
                Volume
              </label>
              <span className="font-mono text-sm text-signal-text">{values.soundVolume}%</span>
            </div>
            <div className="flex items-center gap-3">
              <VolumeX className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <input
                id={volumeId}
                type="range"
                min={0}
                max={100}
                step={5}
                value={values.soundVolume}
                onChange={(e) => setValues((s) => ({ ...s, soundVolume: Number(e.target.value) }))}
                className="range range-primary range-sm h-11 flex-1"
              />
              <Volume2 className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </div>
          </div>
        )}
      </Section>

      <div>
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className={cn("btn btn-primary h-12 w-full rounded-xl text-base", saved && "btn-success")}
        >
          {isPending ? (
            <span className="loading loading-spinner loading-sm" aria-label="Saving" />
          ) : saved ? (
            "Saved"
          ) : (
            "Save settings"
          )}
        </button>
        {error && (
          <p role="alert" className="mt-3 text-sm text-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
