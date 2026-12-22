import { ImageResponse } from "next/og";

/** App icon drawn from the wordmark: "PG" on the yellow meter colour, on the ink green. */
export function appIcon(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f1f17" }}>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center", background: "#ffcf33", color: "#0f1f17",
          borderRadius: size * 0.14, width: size * 0.62, height: size * 0.46, fontSize: size * 0.3, fontWeight: 700, letterSpacing: -size * 0.01,
        }}>PG</div>
      </div>
    ),
    { width: size, height: size },
  );
}
