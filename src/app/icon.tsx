import { ImageResponse } from "next/og";

// Horus AI favicon — Basey India firebrick red (#B22222) rounded
// square with the Eye of Horus symbol (simplified as a stylized eye).
// Next.js renders this at build time and auto-injects <link rel="icon">
// into <head>.

export const runtime = "edge";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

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
          background: "#B22222",
          borderRadius: 6,
        }}
      >
        {/* Stylised "H" for Horus */}
        <div
          style={{
            display: "flex",
            color: "#FFF2DF",
            fontSize: 20,
            fontWeight: 800,
            fontFamily: "sans-serif",
            letterSpacing: "-1px",
          }}
        >
          H
        </div>
      </div>
    ),
    { ...size },
  );
}
