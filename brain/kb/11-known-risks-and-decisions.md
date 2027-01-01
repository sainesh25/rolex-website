# Known risks and decisions

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## Remediation decisions, measurements and open limitations (2027-01-01)

- Root causes fixed: (1) loader hang without WebGL — `webglSupported` gated StaticWatch but ModelLoader was the only caller of `setState({loaded:true})`, so without a canvas `loaded` stayed false and the overlay never dismissed; replaced by initMachine + useInitController (capability probe → assets → first frame, 14s watchdog, rejection/error listeners, context loss). (2) placeholder `mailto:concierge@example.com` + showroom copy removed; footer now Inspect the watch / Discover the movement / rolex.com + independence disclaimer. (3) DOF used normalised focusDistance (0.012) with bokehScale 2.6 → world-unit coc focusDistance = camera distance, bokehScale 0 except story macro. (4) dial print enlarged/re-spaced below 0.7R, dial_print emissive 0.18, crystal env 0.85. (5) camera now has Dial (macro) and 3/4 presets; deep link `view=movement` enables interiorFocus+exploded.
- Static fallback images are self-rendered from the 3D scene by scripts/capture-fallback.mjs into public/images/fallback/*.jpg (1280×800, ~27–118 KB each, 7 views). Re-run `npm run capture:fallback` after visual changes.
- Measured (Playwright Chromium + SwiftShader, 1440×900, 1 run each, NOT real-GPU numbers): old production — loader dismissed ≈9.8 s, scripts 550 KB, GLB 1271 KB, DOM 116; new production cold ≈16.1 s (first request after deploy), warm ≈2.6 s to INTERACTIVE_READY, scripts 553 KB, GLB 1271 KB, DOM 117; local prod build ≈1.9 s. fpsOver3s 2.7–4.7 is software-rasteriser bound, not representative of GPU hardware.
- Known limitations: movement is illustrative; environment maps are procedurally baked (no HDR files); no KTX2/Draco (meshopt only); WebGPU detected but WebGL2 is used; Vercel preview URLs require protection bypass; scroll story verified via programmatic scroll in Chromium, not on a physical touch device.

_Recorded by Studio run `6b378d399016c007d1640128` · decision · 2027-01-01T13:05:49.362Z_

Evidence:
- temp/verification-before.log
- temp/perf.mjs
- scripts/capture-fallback.mjs
