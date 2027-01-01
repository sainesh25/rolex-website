# UI and routes

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## Routes and controls (verified 2026-12-31)

- Single route `/` (client page) hosting a fixed WebGL canvas plus a 7-section scroll runway; footer `#enquiry` holds the final CTA.
- Story chapters (progress ranges in `STORY_PHASES`, `src/lib/store.ts`): intro 0–15%, macro 15–30%, exploded 30–50%, movement 50–65%, underwater 65–80%, reassembly 80–90%, final reveal 90–100%. `StoryDirector` auto-switches environments per chapter (studio → midnight → emerald → underwater → studio).
- Inspection mode (`WatchConfigurator`, DOM outside the canvas): camera presets Front/Side/Back/Top/Movement/Reset, exploded toggle, night mode, auto-rotate, fullscreen, 6 environments, bezel minute stepping, ±12 h time-setting slider, keyboard map (arrows, +/−, E, N, B, 1–6, R, F, Esc; `I` enters from the story).
- Timekeeping: `useWatchTime` computes angles from `Date` each frame; seconds advance at 8 beats/s (28 800 vph). Date wheel rotation = `((date-1)/31)*2π - π/2`.
- Non-WebGL fallback: `StaticWatch` SVG face whose hands still track local time.

_Recorded by Studio run `6b366a80c618fb42f0aabaac` · verified_change · 2026-12-31T15:05:35.952Z_

Evidence:
- src/app/page.tsx
- src/components/three/WatchConfigurator.tsx
- src/hooks/useWatchTime.ts
- src/components/ui/StaticWatch.tsx

## Movement inspection controls (verified 2027-01-01)

- Inspect → Camera → "Movement" sets `interiorFocus: true` and `exploded: true` (WatchConfigurator `chooseView`); other camera presets / Reset (`R`) / Esc clear it. Deep link `/?mode=inspect&view=movement` does the same.
- While `interiorFocus` is true the case back and bracelet are hidden, the movement rig lights fade in, and the camera targets [0, 0.32, −1.15] (the watch floats at y≈+0.34, so inspection camera targets include that offset).
- Scroll story chapter 3 (Mechanical movement, 50–65%) sets `interiorFocus` via StoryDirector and uses camera keyframes p≈0.545 (side profile) and p=0.6 (back view, pos [−3.6, −2.0, −9.2]).

_Recorded by Studio run `6b376af69016c007d1640102` · verified_change · 2027-01-01T09:18:14.065Z_

Evidence:
- src/components/three/WatchConfigurator.tsx
- src/components/three/CameraController.tsx
- src/components/three/RolexScene.tsx
