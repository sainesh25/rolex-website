"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/ui/Header";
import { HotspotOverlay } from "@/components/ui/HotspotOverlay";
import { LoaderOverlay } from "@/components/ui/LoaderOverlay";
import { StaticWatch } from "@/components/ui/StaticWatch";
import { StoryOverlay } from "@/components/ui/StoryOverlay";
import { WatchConfigurator } from "@/components/three/WatchConfigurator";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { ENVIRONMENT_ORDER } from "@/lib/environments";
import { STORY_PHASES, setState, useExperienceState, type EnvironmentId } from "@/lib/store";
import { requestInspectView, type InspectView } from "@/components/three/CameraController";

const INSPECT_VIEW_IDS: InspectView[] = ["front", "side", "back", "top", "movement", "reset"];

/** Deep links: /?mode=inspect&view=movement&exploded=1&env=emerald&night=1 */
function applyDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const env = params.get("env");
  const view = params.get("view");
  const patch: Parameters<typeof setState>[0] = {};
  if (mode === "inspect" || mode === "story") patch.viewMode = mode;
  if (env && (ENVIRONMENT_ORDER as string[]).includes(env)) {
    patch.environment = env as EnvironmentId;
  }
  if (params.get("exploded") === "1") patch.exploded = true;
  if (params.get("night") === "1") patch.nightMode = true;
  if (view === "movement") {
    patch.interiorFocus = true;
    if (patch.exploded === undefined) patch.exploded = true;
  }
  if (Object.keys(patch).length > 0) setState(patch);
  if (view && (INSPECT_VIEW_IDS as string[]).includes(view)) {
    requestInspectView(view as InspectView);
  }
}

const RolexScene = dynamic(() => import("@/components/three/RolexScene").then((m) => m.RolexScene), {
  ssr: false,
  loading: () => <div className="scene-skeleton" aria-hidden="true" />,
});

export default function Page() {
  const storyRef = useRef<HTMLDivElement>(null);
  const viewMode = useExperienceState((s) => s.viewMode);
  const webglSupported = useExperienceState((s) => s.webglSupported);

  useScrollAnimation(storyRef, viewMode === "story");

  useEffect(() => {
    applyDeepLink();
  }, []);

  return (
    <main className="app" data-mode={viewMode}>
      <div className="scene-layer">{webglSupported ? <RolexScene /> : <StaticWatch />}</div>

      <Header />
      <HotspotOverlay />
      <StoryOverlay />
      <WatchConfigurator />
      <LoaderOverlay />

      {/* Scroll runway: one viewport per chapter, scrubbed by ScrollTrigger. */}
      <div className="story-scroll" ref={storyRef} aria-hidden="true">
        {STORY_PHASES.map((phase) => (
          <section key={phase.id} className="story-stop" />
        ))}
      </div>

      <footer id="enquiry" className="enquiry">
        <div className="enquiry-inner">
          <p className="kicker">Enquiry</p>
          <h2>Arrange a private viewing</h2>
          <p className="body">
            Our specialists will contact you to arrange a personal presentation of the Submariner
            Date, reference 126610LN, in the showroom of your choice.
          </p>
          <div className="cta-row">
            <a className="btn primary" href="mailto:concierge@example.com?subject=Submariner%20126610LN%20enquiry">
              Email the concierge
            </a>
            <a className="btn ghost" href="#top">
              Back to the top
            </a>
          </div>
          <p className="fineprint">
            This is an independent concept experience built for demonstration purposes. Rolex,
            Submariner, Oyster, Oystersteel and Cerachrom are trademarks of their respective owner.
            The 3D watch is a procedural reconstruction; the movement is an illustrative
            representation.
          </p>
        </div>
      </footer>
    </main>
  );
}
