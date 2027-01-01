"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ENVIRONMENT_LIST, ENVIRONMENTS, ENVIRONMENT_ORDER } from "@/lib/environments";
import { setState, useExperienceState } from "@/lib/store";
import { computeWatchAngles } from "@/hooks/useWatchTime";
import { nudgeInspectCamera, requestInspectView } from "./CameraController";
import type { InspectView } from "@/lib/navigation";
import { isFallbackActive } from "@/lib/initMachine";

const VIEWS: { id: InspectView; label: string }[] = [
  { id: "front", label: "Front" },
  { id: "three-quarter", label: "3/4" },
  { id: "side", label: "Side" },
  { id: "back", label: "Back" },
  { id: "top", label: "Top" },
  { id: "macro", label: "Dial" },
  { id: "movement", label: "Movement" },
  { id: "reset", label: "Reset" },
];

const KEYS = [
  ["← / →", "orbit horizontally"],
  ["↑ / ↓", "orbit vertically"],
  ["+ / −", "zoom"],
  ["E", "exploded view"],
  ["N", "night mode"],
  ["B", "rotate bezel"],
  ["1–6", "lighting environment"],
  ["R", "reset camera"],
  ["F", "fullscreen"],
  ["Esc", "exit inspection"],
];

/**
 * Inspection-mode command bar: camera views, exploded view, bezel rotation,
 * night mode, lighting environments, time setting, fullscreen and keyboard
 * shortcuts. Rendered outside the Canvas as regular accessible DOM.
 */
export function WatchConfigurator() {
  const viewMode = useExperienceState((s) => s.viewMode);
  const exploded = useExperienceState((s) => s.exploded);
  const nightMode = useExperienceState((s) => s.nightMode);
  const autoRotate = useExperienceState((s) => s.autoRotate);
  const environment = useExperienceState((s) => s.environment);
  const bezelTurns = useExperienceState((s) => s.bezelTurns);
  const timeOffset = useExperienceState((s) => s.timeOffsetMinutes);
  const timeSetting = useExperienceState((s) => s.timeSetting);
  const fallback = useExperienceState((s) => isFallbackActive(s.init.phase));
  const [now, setNow] = useState<number | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("inspect-active", viewMode === "inspect");
    return () => document.body.classList.remove("inspect-active");
  }, [viewMode]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  }, []);

  const exitInspect = useCallback(() => {
    setState({ viewMode: "story", exploded: false, autoRotate: false, interiorFocus: false });
    requestInspectView("reset");
  }, []);

  // The movement preset lifts the case back and separates the layers.
  const chooseView = useCallback((view: InspectView) => {
    if (view === "movement") {
      setState({ interiorFocus: true, exploded: true });
    } else {
      setState({ interiorFocus: false });
    }
    requestInspectView(view);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      const key = event.key;

      if (fallback) return;
      if (viewMode !== "inspect") {
        if (key.toLowerCase() === "i") {
          event.preventDefault();
          setState({ viewMode: "inspect" });
        }
        return;
      }

      switch (key) {
        case "ArrowLeft":
          event.preventDefault();
          nudgeInspectCamera(-0.16, 0);
          break;
        case "ArrowRight":
          event.preventDefault();
          nudgeInspectCamera(0.16, 0);
          break;
        case "ArrowUp":
          event.preventDefault();
          nudgeInspectCamera(0, -0.12);
          break;
        case "ArrowDown":
          event.preventDefault();
          nudgeInspectCamera(0, 0.12);
          break;
        case "+":
        case "=":
          nudgeInspectCamera(0, 0, -0.12);
          break;
        case "-":
        case "_":
          nudgeInspectCamera(0, 0, 0.12);
          break;
        case "e":
        case "E":
          setState({ exploded: !exploded });
          break;
        case "n":
        case "N":
          setState({ nightMode: !nightMode });
          break;
        case "b":
        case "B":
          setState({ bezelTurns: bezelTurns + 1 / 60 });
          break;
        case "r":
        case "R":
          setState({ interiorFocus: false });
          requestInspectView("reset");
          break;
        case "f":
        case "F":
          toggleFullscreen();
          break;
        case "Escape":
          exitInspect();
          break;
        default:
          if (/^[1-6]$/.test(key)) {
            const id = ENVIRONMENT_ORDER[Number(key) - 1];
            if (id) setState({ environment: id });
          }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewMode, exploded, nightMode, bezelTurns, toggleFullscreen, exitInspect, fallback]);

  const angles = useMemo(
    () => computeWatchAngles(new Date((now ?? 0) + timeOffset * 60000), false),
    [now, timeOffset],
  );
  const clockLabel = useMemo(() => {
    if (now === null) return "--:--:--";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(angles.hours24)}:${pad(angles.minutes)}:${pad(angles.seconds)}`;
  }, [angles, now]);

  if (viewMode !== "inspect" || fallback) return null;

  const preset = ENVIRONMENTS[environment];

  return (
    <section className="configurator" aria-label="Watch inspection controls">
      <header className="configurator-head">
        <div>
          <p className="kicker">Inspection mode</p>
          <h2>Submariner Date 126610LN</h2>
        </div>
        <button type="button" className="btn ghost sm" onClick={exitInspect}>
          Exit <kbd>Esc</kbd>
        </button>
      </header>

      <div className="configurator-grid">
        <fieldset>
          <legend>Camera</legend>
          <div className="chip-row">
            {VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                className="chip"
                onClick={() => chooseView(view.id)}
              >
                {view.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Experience</legend>
          <div className="chip-row">
            <button
              type="button"
              className="chip toggle"
              aria-pressed={exploded}
              onClick={() => setState({ exploded: !exploded })}
            >
              Exploded view
            </button>
            <button
              type="button"
              className="chip toggle"
              aria-pressed={nightMode}
              onClick={() => setState({ nightMode: !nightMode })}
            >
              Night mode
            </button>
            <button
              type="button"
              className="chip toggle"
              aria-pressed={autoRotate}
              onClick={() => setState({ autoRotate: !autoRotate })}
            >
              Auto-rotate
            </button>
            <button type="button" className="chip" onClick={toggleFullscreen}>
              {fullscreen ? "Exit fullscreen" : "Fullscreen"} <kbd>F</kbd>
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Lighting environment</legend>
          <div className="chip-row">
            {ENVIRONMENT_LIST.map((env, index) => (
              <button
                key={env.id}
                type="button"
                className="chip toggle"
                aria-pressed={env.id === environment}
                title={env.tagline}
                onClick={() => setState({ environment: env.id })}
              >
                {env.label} <kbd>{index + 1}</kbd>
              </button>
            ))}
          </div>
          <p className="hint">{preset.tagline}</p>
        </fieldset>

        <fieldset>
          <legend>Bezel</legend>
          <div className="chip-row">
            <button
              type="button"
              className="chip"
              onClick={() => setState({ bezelTurns: bezelTurns - 1 / 60 })}
            >
              − minute
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => setState({ bezelTurns: bezelTurns + 1 / 60 })}
            >
              + minute <kbd>B</kbd>
            </button>
            <button type="button" className="chip" onClick={() => setState({ bezelTurns: 0 })}>
              Zero marker
            </button>
          </div>
          <p className="hint">
            Cerachrom insert rotated {(Math.abs(bezelTurns) * 360).toFixed(0)}° from the zero index.
          </p>
        </fieldset>

        <fieldset>
          <legend>Time setting</legend>
          <label className="time-row">
            <span>
              Displayed time <strong>{clockLabel}</strong>
            </span>
            <input
              type="range"
              min={-720}
              max={720}
              step={1}
              value={timeOffset}
              aria-label="Shift displayed time in minutes"
              onChange={(event) =>
                setState({ timeOffsetMinutes: Number(event.target.value), timeSetting: true })
              }
            />
          </label>
          <div className="chip-row">
            <button
              type="button"
              className="chip"
              onClick={() => setState({ timeOffsetMinutes: 0, timeSetting: false })}
            >
              Live local time
            </button>
          </div>
          <p className="hint">
            The hands follow your device clock; the slider winds them up to ±12 hours.
          </p>
        </fieldset>

        <fieldset className="keys">
          <legend>Keyboard controls</legend>
          <ul>
            {KEYS.map(([key, action]) => (
              <li key={key}>
                <kbd>{key}</kbd> <span>{action}</span>
              </li>
            ))}
          </ul>
        </fieldset>
      </div>
    </section>
  );
}
