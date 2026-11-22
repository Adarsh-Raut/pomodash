"use client";

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
} from "chart.js";

// Register only what the stats page uses, so the bundle stays small.
Chart.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip);

/** A diagonal-stripe fill for partial (cut-short) time. */
export function stripePattern(color: string): CanvasPattern | string {
  if (typeof document === "undefined") return color;
  const size = 8;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return color;
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-2, size + 2);
  ctx.lineTo(size + 2, -2);
  ctx.moveTo(-2, 2);
  ctx.lineTo(2, -2);
  ctx.moveTo(size - 2, size + 2);
  ctx.lineTo(size + 2, size - 2);
  ctx.stroke();
  return ctx.createPattern(canvas, "repeat") ?? color;
}
