// Calm, cool palette that sits with the blue theme; amber/rose only as accents.
export const PALETTE = ["#5aa9ff", "#6fd3b8", "#a9b8ff", "#f3c673", "#f5a3c0", "#7dd3fc", "#c4a8f5", "#9db0cc"];
export const PARTIAL_SUFFIX = "__partial";

export const isPartialSeries = (id: string) => id.endsWith(PARTIAL_SUFFIX);
export const baseTaskId = (id: string) =>
  isPartialSeries(id) ? id.slice(0, -PARTIAL_SUFFIX.length) : id;

/** Same colours in the chart, donut, legend and table, keyed by the task id. */
export function taskColorMap(tasks: { id: string }[]) {
  const bases = [...new Set(tasks.map((t) => baseTaskId(t.id)))];
  return new Map(bases.map((id, i) => [id, PALETTE[i % PALETTE.length]]));
}
