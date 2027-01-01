"use client";

import { setState, useExperienceState } from "@/lib/store";

const PHASE_COPY = [
  {
    kicker: "Submariner Date · Reference 126610LN",
    title: "The reference diver",
    body: "41 mm Oystersteel case, Cerachrom bezel, lacquer dial. Scroll to take the watch apart and put it back together again.",
  },
  {
    kicker: "15% — Macro",
    title: "Every surface, considered",
    body: "The sapphire crystal carries a Cyclops lens over the date. Under it: Chromalight hour markers set in 18 ct gold, a sweep of sunburst lacquer and a bezel engraved to the minute.",
  },
  {
    kicker: "30% — Exploded view",
    title: "Eleven layers of engineered steel",
    body: "Bezel, crystal, hands, dial, calibre and case back separate along the watch axis so each component can be read on its own.",
  },
  {
    kicker: "50% — Mechanical movement",
    title: "An illustrative perpetual calibre",
    body: "Gears, oscillating weight and a balance wheel beating at 28,800 vph. This is a stylised representation of the movement, not an engineering drawing.",
  },
  {
    kicker: "65% — Underwater",
    title: "300 metres and still readable",
    body: "Procedural caustics, volumetric light shafts and marine snow — the same Chromalight that glows in the dark stays legible in the shallows.",
  },
  {
    kicker: "80% — Reassembly",
    title: "Everything returns to its place",
    body: "The layers close up again, tolerances tight, bracelet refolded. Scroll back at any time — the sequence runs in both directions.",
  },
  {
    kicker: "90% — Final reveal",
    title: "Oyster Perpetual Date Submariner",
    body: "Oystersteel · 41 mm · Cerachrom · 300 m water resistance.",
  },
];

const PROGRESS_LABELS = [
  "Introduction",
  "Macro",
  "Exploded",
  "Movement",
  "Underwater",
  "Reassembly",
  "Reveal",
];

export function StoryOverlay() {
  const phase = useExperienceState((s) => s.storyPhase);
  const viewMode = useExperienceState((s) => s.viewMode);
  const copy = PHASE_COPY[phase] ?? PHASE_COPY[0];

  return (
    <div className={`story-overlay${viewMode === "inspect" ? " is-hidden" : ""}`}>
      <article className="story-card" key={phase}>
        <p className="kicker">{copy.kicker}</p>
        <h1>{copy.title}</h1>
        <p className="body">{copy.body}</p>
        {phase === 0 && (
          <p className="scroll-hint" aria-hidden="true">
            <span className="scroll-wheel" /> Scroll
          </p>
        )}
        {phase === 6 && (
          <div className="cta-row">
            <a className="btn primary" href="#enquiry">
              Request an appointment
            </a>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setState({ viewMode: "inspect" })}
            >
              Inspect in 360°
            </button>
          </div>
        )}
      </article>

      <ol className="story-progress" aria-label="Story chapters">
        {PROGRESS_LABELS.map((label, index) => (
          <li key={label} className={index === phase ? "is-active" : ""}>
            <span>{label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
