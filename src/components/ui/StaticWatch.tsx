"use client";

import { useEffect, useMemo, useState } from "react";
import { computeWatchAngles } from "@/hooks/useWatchTime";
import { FALLBACK_MESSAGES } from "@/lib/initMachine";
import { useExperienceState } from "@/lib/store";

interface StaticView {
  id: string;
  label: string;
  src: string;
  alt: string;
  caption: string;
}

/**
 * Self-rendered product views captured from this project's own 3D watch model
 * (scripts/capture-fallback.mjs). Stored locally, no third-party imagery.
 */
export const FALLBACK_VIEWS: StaticView[] = [
  {
    id: "front",
    label: "Front",
    src: "/images/fallback/front.jpg",
    alt: "Submariner Date 126610LN, front product view on a dark studio background",
    caption: "Full front view — Cerachrom bezel, lacquer dial and Cyclops lens.",
  },
  {
    id: "three-quarter",
    label: "Three-quarter",
    src: "/images/fallback/three-quarter.jpg",
    alt: "Submariner Date 126610LN seen from a three-quarter angle",
    caption: "Three-quarter view showing the case profile, crown guards and lugs.",
  },
  {
    id: "rear",
    label: "Case back",
    src: "/images/fallback/rear.jpg",
    alt: "Rear view of the Submariner Date showing the screw-down Oyster case back",
    caption: "Screw-down Oyster case back with the scalloped tool rim.",
  },
  {
    id: "dial-macro",
    label: "Dial macro",
    src: "/images/fallback/dial-macro.jpg",
    alt: "Close-up of the black lacquer dial with Rolex wordmark, hour markers and date window",
    caption: "Dial detail — Chromalight hour markers, printed wordmark and date aperture.",
  },
  {
    id: "movement",
    label: "Movement",
    src: "/images/fallback/movement.jpg",
    alt: "Illustrative mechanical movement with bridges, gear train, jewels and oscillating weight",
    caption:
      "Illustrative movement — skeletonised bridges, gear train, ruby jewels and gold oscillating weight. A stylised reconstruction, not an exact calibre.",
  },
  {
    id: "exploded",
    label: "Exploded",
    src: "/images/fallback/exploded.jpg",
    alt: "Exploded view of the watch showing bezel, crystal, hands, dial, movement and case back separated",
    caption: "Exploded assembly — crystal, bezel, hands, dial, movement and case back along the watch axis.",
  },
  {
    id: "night",
    label: "Night lume",
    src: "/images/fallback/night.jpg",
    alt: "The watch in darkness with glowing blue-green Chromalight hour markers and hands",
    caption: "Night view — Chromalight markers and hands in the dark.",
  },
];

const SPECS: [string, string][] = [
  ["Reference", "126610LN"],
  ["Case", "41 mm Oystersteel, monobloc middle case"],
  ["Bezel", "Unidirectional 60-minute Cerachrom insert"],
  ["Crystal", "Sapphire with Cyclops lens over the date"],
  ["Dial", "Black lacquer, Chromalight display"],
  ["Water resistance", "300 m / 1,000 ft"],
  ["Bracelet", "Oyster, three-piece solid links, Oysterlock clasp"],
  ["Movement", "Illustrative reconstruction, ~28,800 vph"],
];

const CHAPTERS: [string, string][] = [
  ["Introduction", "The complete watch in a dark studio reveal."],
  ["Macro", "Camera moves onto dial, crystal, markers and bezel."],
  ["Exploded view", "Crystal, bezel, hands, dial, movement and case back separate."],
  ["Mechanical movement", "Gear train, oscillating weight and balance wheel."],
  ["Underwater", "Caustics, volumetric light and marine snow at 300 m."],
  ["Reassembly", "Every layer returns to its assembled position."],
  ["Final reveal", "The assembled watch on its display pedestal."],
];

export function StaticWatch({ onRetry }: { onRetry: () => void }) {
  const reason = useExperienceState((s) => s.init.reason);
  const detail = useExperienceState((s) => s.init.detail);
  const phase = useExperienceState((s) => s.init.phase);
  const [activeId, setActiveId] = useState(FALLBACK_VIEWS[0].id);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const active = FALLBACK_VIEWS.find((v) => v.id === activeId) ?? FALLBACK_VIEWS[0];
  const message = reason
    ? FALLBACK_MESSAGES[reason]
    : "Interactive 3D rendering is not available in this browser.";

  const clockLabel = useMemo(() => {
    if (now === null) return "--:--:--";
    const angles = computeWatchAngles(new Date(now), false);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(angles.hours24)}:${pad(angles.minutes)}:${pad(angles.seconds)}`;
  }, [now]);

  return (
    <section
      className="static-experience"
      data-testid="static-fallback"
      data-reason={reason ?? "unknown"}
      data-phase={phase}
      aria-label="Static product presentation"
    >
      <header className="static-head">
        <p className="kicker">Submariner Date · Reference 126610LN</p>
        <h1>The reference diver, in still frames</h1>
        <p className="static-notice" role="note">
          {message} You are seeing a static presentation with self-rendered product views — not an
          interactive 3D scene. Page content, specifications and links below work normally.
        </p>
        {detail ? <p className="static-detail">Technical detail: {detail}</p> : null}
      </header>

      <div className="static-gallery">
        <figure className="static-figure">
          <img
            key={active.id}
            src={active.src}
            alt={active.alt}
            width={1280}
            height={800}
            loading={active.id === "front" ? "eager" : "lazy"}
            decoding="async"
          />
          <figcaption>
            <strong>{active.label}</strong> — {active.caption}
          </figcaption>
        </figure>

        <div className="static-thumbs" role="group" aria-label="Product views">
          {FALLBACK_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              aria-pressed={view.id === active.id}
              className="static-thumb"
              onClick={() => setActiveId(view.id)}
            >
              <img src={view.src} alt="" width={160} height={100} loading="lazy" decoding="async" />
              <span>{view.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="static-actions">
        <button type="button" className="btn primary" onClick={onRetry}>
          Retry interactive 3D
        </button>
        <a className="btn ghost" href="#specs">
          View specifications
        </a>
        <a
          className="btn ghost"
          href="https://www.rolex.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Visit the official Rolex site
        </a>
      </div>

      <section id="specs" className="static-specs" aria-label="Technical specifications">
        <h2>Specifications</h2>
        <dl>
          {SPECS.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>Local time</dt>
            <dd>{clockLabel}</dd>
          </div>
        </dl>
      </section>

      <section className="static-chapters" aria-label="In the interactive experience">
        <h2>In the interactive 3D experience</h2>
        <ol>
          {CHAPTERS.map(([title, body]) => (
            <li key={title}>
              <strong>{title}</strong>
              <span>{body}</span>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
