"use client";

import { useEffect, useState } from "react";
import { computeWatchAngles } from "@/hooks/useWatchTime";

/**
 * Static, high-quality SVG presentation used when WebGL is unavailable.
 * The hands still display the live local time.
 */
export function StaticWatch() {
  const [angles, setAngles] = useState(() => computeWatchAngles(new Date(), false));

  useEffect(() => {
    const id = window.setInterval(
      () => setAngles(computeWatchAngles(new Date(), false)),
      1000,
    );
    return () => window.clearInterval(id);
  }, []);

  const deg = (rad: number) => (rad * 180) / Math.PI;
  const markers = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div className="static-watch" role="img" aria-label="Rolex Submariner Date 126610LN, static presentation">
      <svg viewBox="0 0 400 400" width="100%" height="100%">
        <defs>
          <radialGradient id="steel" cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor="#f4f6f8" />
            <stop offset="45%" stopColor="#9aa1aa" />
            <stop offset="100%" stopColor="#3c4148" />
          </radialGradient>
          <radialGradient id="dial" cx="42%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#17181b" />
            <stop offset="100%" stopColor="#020203" />
          </radialGradient>
        </defs>

        <circle cx="200" cy="200" r="170" fill="url(#steel)" />
        <circle cx="200" cy="200" r="168" fill="none" stroke="#e8ebef" strokeWidth="1.5" opacity="0.6" />
        <circle cx="200" cy="200" r="150" fill="#050506" />
        <circle cx="200" cy="200" r="150" fill="none" stroke="#cfd6dd" strokeWidth="1" opacity="0.5" />

        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2;
          const major = i % 5 === 0;
          const r0 = major ? 126 : 134;
          const r1 = 146;
          return (
            <line
              key={i}
              x1={200 + Math.sin(a) * r0}
              y1={200 - Math.cos(a) * r0}
              x2={200 + Math.sin(a) * r1}
              y2={200 - Math.cos(a) * r1}
              stroke="#e6edf3"
              strokeWidth={major ? 3 : 1.2}
              opacity={i < 15 ? 1 : 0.75}
            />
          );
        })}

        <circle cx="200" cy="200" r="128" fill="#0a0a0b" />

        <g transform={`rotate(${-deg(angles.hour)} 200 200)`}>
          <rect x="193" y="140" width="14" height="70" rx="6" fill="#e4e8ec" />
          <circle cx="200" cy="118" r="17" fill="#e4e8ec" />
          <circle cx="200" cy="118" r="11" fill="#9ff5e2" />
        </g>
        <g transform={`rotate(${-deg(angles.minute)} 200 200)`}>
          <rect x="195" y="76" width="10" height="130" rx="5" fill="#e9edf1" />
          <rect x="196.5" y="92" width="7" height="100" rx="3.5" fill="#9ff5e2" />
        </g>
        <g transform={`rotate(${-deg(angles.second)} 200 200)`}>
          <rect x="198.5" y="62" width="3" height="170" rx="1.5" fill="#f3f6f9" />
          <circle cx="200" cy="96" r="5" fill="#9ff5e2" />
        </g>
        <circle cx="200" cy="200" r="8" fill="#d8dde3" />

        <rect x="318" y="188" width="42" height="26" rx="4" fill="#f4f3ee" stroke="#cfd6dd" strokeWidth="2" />
        <text x="339" y="206" textAnchor="middle" fontSize="16" fontFamily="Helvetica, Arial, sans-serif" fill="#111">
          {angles.date}
        </text>
        <circle cx="336" cy="200" r="26" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.25)" />
      </svg>
      <p className="static-caption">
        WebGL is not available in this browser — showing a static presentation. The hands still
        track your local time.
      </p>
    </div>
  );
}
