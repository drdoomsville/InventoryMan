import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

// Solid blue square with a white "I" — placeholder; replace with a real
// icon before going to production.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e40af",
          color: "#ffffff",
          fontSize: 140,
          fontWeight: 700,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        I
      </div>
    ),
    { ...size },
  );
}
