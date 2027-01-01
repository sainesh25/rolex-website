"use client";

import { setState, useExperienceState } from "@/lib/store";

/** Minimal top bar: wordmark, story/inspect switch. */
export function Header() {
  const viewMode = useExperienceState((s) => s.viewMode);
  const loaded = useExperienceState((s) => s.loaded);

  return (
    <header className="site-header">
      <p className="wordmark">
        <span className="wordmark-crown" aria-hidden="true" />
        SUBMARINER
      </p>
      <div className="header-actions">
        {viewMode === "story" ? (
          <button
            type="button"
            className="btn ghost sm"
            disabled={!loaded}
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
