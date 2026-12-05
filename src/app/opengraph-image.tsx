import { ImageResponse } from "next/og";

export const alt = "NIFES FUTMinna — Students reaching students for Christ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#17162e",
          color: "white",
          padding: "64px",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -120,
            top: -140,
            width: 480,
            height: 480,
            borderRadius: 999,
            background: "rgba(194,24,111,0.45)",
            filter: "blur(30px)",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, letterSpacing: 3 }}>
          <span style={{ textTransform: "uppercase" }}>NIFES FUTMinna</span>
          <span style={{ color: "#ff8fc4", textTransform: "uppercase" }}>Since 1968</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 980 }}>
          <div style={{ fontSize: 82, lineHeight: 0.98, letterSpacing: -3 }}>
            Students reaching students for Christ.
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.35, color: "rgba(224,220,255,0.8)", fontFamily: "Arial, sans-serif" }}>
            A Christ-centred campus fellowship at the Federal University of Technology, Minna.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "rgba(224,220,255,0.65)", fontFamily: "Arial, sans-serif" }}>
          <span>Gidan Kwano · Bosso</span>
          <span>nifesfutminna.com.ng</span>
        </div>
      </div>
    ),
    size,
  );
}
