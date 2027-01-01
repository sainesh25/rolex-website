"use client";

import { isFallbackActive } from "@/lib/initMachine";
import { setState, useExperienceState } from "@/lib/store";

/** Minimal top bar: wordmark, story/inspect switch, retry when in static fallback. */
export function Header({ onRetry }: { onRetry: () => void }) {
  const viewMode = useExperienceState((s) => s.viewMode);
  const phase = useExperienceState((s) => s.init.phase);
  const fallback = isFallbackActive(phase);
  const interactive = phase === "INTERACTIVE_READY";

  return (
    <header className="site-header">
      <p className="wordmark">
        <span className="wordmark-crown" aria-hidden="true" />
        SUBMARINER
      </p>
      <div className="header-actions">
        {fallback ? (
          <button type="button" className="btn ghost sm" onClick={onRetry}>
            Retry interactive 3D
          </button>
        ) : viewMode === "story" ? (
          <button
            type="button"
            className="btn ghost sm"
            disabled={!interactive}
            onClick={() => setState({ viewMode: "inspect" })}
          >
            Inspect 360° <kbd>I</kbd>
          </button>
        ) : (
          <button type="button" className="btn ghost sm" onClick={() => setState({ viewMode: "story" })}>
            Back to story
          </button>
        )}
      </div>
    </header>
  );
}
