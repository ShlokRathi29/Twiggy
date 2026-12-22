import { ImageResponse } from "next/og";

export const alt = "Twiggy Genie — Safety-first food ordering across India";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(135deg, #fffaf3 0%, #ffedd5 55%, #fed7aa 100%)",
          color: "#231811",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            marginBottom: "28px",
          }}
        >
          <div
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "18px",
              background: "linear-gradient(135deg, #fbbf24 0%, #ea580c 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "30px",
              fontWeight: 800,
            }}
          >
            TG
          </div>
          <div style={{ fontSize: "30px", fontWeight: 700, color: "#9a3412" }}>
            Twiggy Genie
          </div>
        </div>
        <div
          style={{
            fontSize: "64px",
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: "-1.5px",
            maxWidth: "920px",
          }}
        >
          Safe, smart food ordering built for your diet &amp; allergies.
        </div>
        <div
          style={{
            marginTop: "24px",
            fontSize: "26px",
            color: "#76604e",
            maxWidth: "860px",
          }}
        >
          Bengaluru · Mumbai · Delhi · Hyderabad · Chennai · Pune
        </div>
      </div>
    ),
    { ...size }
  );
}
