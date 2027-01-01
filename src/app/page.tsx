"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/ui/Header";
import { HotspotOverlay } from "@/components/ui/HotspotOverlay";
import { LoaderOverlay } from "@/components/ui/LoaderOverlay";
import { StaticWatch } from "@/components/ui/StaticWatch";
import { StoryOverlay } from "@/components/ui/StoryOverlay";
import { WatchConfigurator } from "@/components/three/WatchConfigurator";
import { SceneBoundary } from "@/components/three/SceneBoundary";
import { useInitController } from "@/hooks/useInitController";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { parseDeepLink, type InspectView } from "@/lib/navigation";
import { STORY_PHASES, setState, useExperienceState } from "@/lib/store";
import { requestInspectView } from "@/components/three/CameraController";

const RolexScene = dynamic(() => import("@/components/three/RolexScene").then((m) => m.RolexScene), {
  ssr: false,
  loading: () => <div className="scene-skeleton" aria-hidden="true" />,
});

/** Deep links: /?mode=inspect&view=movement&exploded=1&env=emerald&night=1 */
function applyDeepLink() {
  const { patch, view } = parseDeepLink(window.location.search);
  if (Object.keys(patch).length > 0) setState(patch);
  if (view) requestInspectView(view as InspectView);
}

export default function Page() {
  const storyRef = useRef<HTMLDivElement>(null);
  const viewMode = useExperienceState((s) => s.viewMode);
  const initPhase = useExperienceState((s) => s.init.phase);
  const { retry, fallback, showRenderer } = useInitController();
  const interactive = initPhase === "INTERACTIVE_READY";
  const sceneAttempt = useExperienceState((s) => s.init.attempt);

  useScrollAnimation(storyRef, viewMode === "story" && !fallback);

  useEffect(() => {
    applyDeepLink();
  }, []);

  const openInspect = () => {
    if (interactive) setState({ viewMode: "inspect" });
  };

  const openMovement = () => {
    if (!interactive) return;
    setState({ viewMode: "inspect", interiorFocus: true, exploded: true });
    requestInspectView("movement");
  };

  return (
    <main
      id="top"
      className="app"
      data-mode={viewMode}
      data-fallback={fallback ? "true" : "false"}
      data-init={initPhase}
    >
      {showRenderer ? (
        <div className="scene-layer">
          <SceneBoundary key={sceneAttempt}>
            <RolexScene />
          </SceneBoundary>
        </div>
      ) : null}

      {fallback ? <StaticWatch onRetry={retry} /> : null}

      <Header onRetry={retry} />
      {!fallback && <HotspotOverlay />}
      {!fallback && <StoryOverlay />}
      {!fallback && <WatchConfigurator />}
      <LoaderOverlay key={sceneAttempt} />

      {/* Scroll runway: one viewport per chapter, scrubbed by ScrollTrigger. */}
      {!fallback && (
        <div className="story-scroll" ref={storyRef} aria-hidden="true">
          {STORY_PHASES.map((phase) => (
            <section key={phase.id} className="story-stop" />
          ))}
        </div>
      )}

      <footer id="enquiry" className="enquiry">
        <div className="enquiry-inner">
          <p className="kicker">Reference 126610LN</p>
          <h2>Explore the Submariner Date</h2>
          <p className="body">
            Continue through the experience: explore the full watch, inspect its components in 3D,
            or read about the Submariner on the official Rolex website. This site is an independent
            concept experience — it does not take enquiries, bookings or orders.
          </p>
          <div className="cta-row">
            {interactive ? (
              <>
                <button type="button" className="btn primary" onClick={openInspect}>
                  Inspect the watch
                </button>
                <button type="button" className="btn ghost" onClick={openMovement}>
                  Discover the movement
                </button>
              </>
            ) : fallback ? (
              <>
                <button type="button" className="btn primary" onClick={retry}>
                  Retry interactive 3D
                </button>
                <a className="btn ghost" href="#top">
                  Explore the Submariner
                </a>
              </>
            ) : (
              <a className="btn ghost" href="#top">
                Explore the Submariner
              </a>
            )}
            <a
              className="btn ghost"
              href="https://www.rolex.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit the official Rolex site
            </a>
          </div>
          <p className="fineprint">
            Independent concept experience built for demonstration purposes, not affiliated with,
            endorsed by or connected to Rolex SA. Rolex, Submariner, Oyster, Oystersteel and
            Cerachrom are trademarks of their respective owner. The 3D watch is a procedural
            reconstruction rendered from a CAD-derived model; the movement is an illustrative
            representation, not an exact calibre.
          </p>
        </div>
      </footer>
    </main>
  );
}
