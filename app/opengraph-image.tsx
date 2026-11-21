import { ImageResponse } from "next/og";

export const alt = "Pomodash — a calm Pomodoro timer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 96px",
          background: "#111c2e",
          color: "#eef3fb",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 560 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36, fontWeight: 600 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: "#4c9bff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 20, height: 20, borderRadius: 20, border: "5px solid #0b1626" }} />
            </div>
            Pomodash
          </div>
          <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2 }}>
            Focus in 25-minute blocks.
          </div>
          <div style={{ fontSize: 30, color: "#9db0cc" }}>Tasks, weekly stats and streaks.</div>
        </div>
        <div style={{ position: "relative", width: 340, height: 340, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", width: 340, height: 340, borderRadius: 340, border: "26px solid #223756" }} />
          <div style={{ position: "absolute", width: 340, height: 340, borderRadius: 340, border: "26px solid #5aa9ff", borderRightColor: "transparent", borderBottomColor: "transparent", transform: "rotate(-20deg)" }} />
          <div style={{ fontSize: 88, fontWeight: 600 }}>25:00</div>
        </div>
      </div>
    ),
    size,
  );
}
