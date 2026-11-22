/**
 * The Pomodash mark: a single-stroke hourglass (bow-tie outline, 24 x 24 grid).
 * Used by the in-app logo, favicon, Apple touch icon and share image.
 */
export const HOURGLASS_PATH =
  "M15.24 2H8.76004C5.00004 2 4.71004 5.38 6.74004 7.22L17.26 16.78C19.29 18.62 19 22 15.24 22H8.76004C5.00004 22 4.71004 18.62 6.74004 16.78L17.26 7.22C19.29 5.38 19 2 15.24 2Z";

export const BRAND = {
  /** Neutral dark tile behind the mark in the favicon / app icons. */
  tile: "#1C1C1E",
  /** Mark colour on the dark tile (matches the app's dark-theme blue). */
  stroke: "#4C9BFF",
  strokeWidth: 1.8,
} as const;
