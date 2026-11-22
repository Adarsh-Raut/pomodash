// Tiny hand-drawn charts for the highlight cards. Plain SVG: instant, crisp, no library.

function smoothPath(pts: [number, number][]) {
  if (pts.length === 0) return "";
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function Sparkline({ values }: { values: number[] }) {
  const W = 220;
  const H = 56;
  const max = Math.max(1, ...values);
  const pts: [number, number][] =
    values.length === 1
      ? [[0, H - 6], [W, H - 6]]
      : values.map((v, i) => [(i / (values.length - 1)) * W, H - 6 - (v / max) * (H - 18)]);
  const line = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-14 w-full">
      <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="currentColor" opacity="0.14" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function MiniBars({ values }: { values: number[] }) {
  const n = Math.max(1, values.length);
  const W = 180;
  const H = 48;
  const gap = n > 14 ? 2 : 10;
  const bw = (W - gap * (n - 1)) / n;
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="mt-auto h-12 w-full">
      {values.map((v, i) => {
        const h = Math.max(3, (v / max) * (H - 2));
        return (
          <rect
            key={i}
            x={i * (bw + gap)}
            y={H - h}
            width={bw}
            height={h}
            rx={Math.min(4, bw / 2)}
            className={i === peak && v > 0 ? "fill-signal" : "fill-track"}
          />
        );
      })}
    </svg>
  );
}

export function StreakDots({ days }: { days: { key: string; label: string; active: boolean }[] }) {
  const activeCount = days.filter((d) => d.active).length;
  return (
    <div
      role="img"
      aria-label={`Active on ${activeCount} of the last 7 days`}
      className="mt-auto flex gap-2"
    >
      {days.map((d) => (
        <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
          <span
            className={`aspect-square w-full max-w-5 rounded-full border-[1.5px] ${d.active ? "border-signal bg-signal" : "border-muted/60"}`}
          />
          <span className="text-[10px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const C = 2 * Math.PI * 40;
  const pct = Math.min(1, done / Math.max(1, goal));
  return (
    <svg
      viewBox="0 0 100 100"
      className="h-24 w-24 shrink-0 -rotate-90"
      role="img"
      aria-label={`${Math.round(pct * 100)} percent of today's goal`}
    >
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="10" className="stroke-track" />
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        className="stroke-signal"
        strokeDasharray={C}
        strokeDashoffset={C * (1 - pct)}
        style={{ transition: "stroke-dashoffset 600ms ease" }}
      />
    </svg>
  );
}
