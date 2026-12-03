import { ImageResponse } from "next/og";
import { db } from "@/lib/database";
import { normalizeMontolabDeep } from "@/lib/brand-rebrand";

export const runtime = "nodejs";
export const alt = "Montolab — Future Tech & Automation";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const settings = normalizeMontolabDeep(await db.getSiteSettings());

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F2F4F7",
          backgroundImage:
            "radial-gradient(circle at 18% 15%, rgba(10, 11, 13, 0.05), transparent 52%), radial-gradient(circle at 86% 12%, rgba(224, 72, 72, 0.08), transparent 48%)",
          padding: "68px 76px",
          fontFamily: "sans-serif",
          color: "#0A0B0D",
        }}
      >
        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "13px",
                backgroundColor: "#0A0B0D",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="34" height="28" viewBox="0 0 64 52" fill="#FFFFFF">
                <path d="M 0.5 14.2 H 11.5 V 5.82 A 18.5 18.5 0 0 1 32.3 9.34 A 18.5 18.5 0 0 1 63.8 22.5 V 49.5 H 53.3 V 22.5 C 53.3 16.8 49.9 14.2 45.3 14.2 C 40.7 14.2 37.3 16.8 37.3 22.5 V 49.5 H 27.3 V 22.5 C 27.3 16.8 23.9 14.2 19.1 14.2 C 13.7 14.2 11.5 15.8 11.5 20.8 V 49.5 H 0.5 Z" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "32px",
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  color: "#0A0B0D",
                }}
              >
                {settings.companyName.toLowerCase()}
              </span>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#475569",
                }}
              >
                FUTURE TECH &amp; AUTOMATION
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: "999px",
              backgroundColor: "#FFFFFF",
              border: "1px solid #CBD5E1",
              color: "#0A0B0D",
              fontSize: "15px",
              fontWeight: 600,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {settings.targetMarkets.join(" · ")}
          </div>
        </div>

        {/* Center Narrative */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "17px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#D94444",
            }}
          >
            {settings.positioning}
          </div>
          <div
            style={{
              fontSize: "60px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.038em",
              color: "#0A0B0D",
              maxWidth: "980px",
            }}
          >
            {settings.tagline}
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#334155",
              maxWidth: "900px",
            }}
          >
            Lead qualification, grounded AI customer support, and deterministic workflow automation engineered with human-in-the-loop guardrails.
          </div>
        </div>

        {/* Bottom Architectural Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "24px",
            borderTop: "1px solid #CBD5E1",
            fontSize: "17px",
            color: "#475569",
          }}
        >
          <span>Principal Architect: {settings.founderName}</span>
          <span style={{ color: "#0A0B0D", fontWeight: 600 }}>
            100% Client IP Ownership · Deterministic Guardrails
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
