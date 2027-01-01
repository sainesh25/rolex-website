# Architecture

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## 3D Submariner experience architecture (verified 2026-12-31)

- Next.js 16 (app router, Turbopack) + React 19 + TypeScript, deployed as a single static route `/`.
- Geometry is authored once in `src/lib/watch/parts.ts` as a `PartDef` tree (units: cm, watch axis = +Z, 12 o'clock = +Y, crown = +X) using Lathe/Extrude/custom gear builders in `geometryUtils.ts`, dimensions in `dimensions.ts`.
- `scripts/export-model.mjs` (`npm run export:model`) runs the TS builder with Node 24 type-stripping, exports GLB via `GLTFExporter` (with a FileReader shim) and meshopt-compresses it with gltf-transform to `public/models/rolex-submariner.glb` (43 meshes, 47,897 tris, ~1.05 MB).
- Runtime (`src/components/three/`) loads that GLB with `useGLTF(url, false, true)` (meshopt decoder, no draco/CDN) and re-binds materials by glTF material name to the procedural PBR set in `src/lib/watch/materials.ts` (canvas textures in `textures.ts`: dial, dial print, bezel print, date wheel, brushed roughness, perlage). If the GLB fails, an error boundary falls back to the identical procedural `buildWatchObject()`.
- Experience state: `src/lib/store.ts` (`useSyncExternalStore`); per-frame values live in the mutable `runtime` object so scrolling never re-renders React. Scroll story = GSAP ScrollTrigger scrubbing `runtime.scrollProgress` over 7 × 100vh `.story-stop` sections.
- Hotspot annotations are DOM labels projected from 3D (drei `<Html>` was removed: its react-root unmount logs a React 19 concurrent-unmount error under StrictMode).
- Rendering uses WebGL2 only; WebGPU is detected and reported by `useGPUPerformance` but not used (transmission/anisotropy/postprocessing parity). Environment maps are generated locally via drei `<Environment>` + `<Lightformer>` (no external HDR URLs); the env map is re-baked by keying on environment id.
- Deep links: `/?mode=inspect&view=movement&exploded=1&env=emerald&night=1`.

_Recorded by Studio run `6b366a80c618fb42f0aabaac` · decision · 2026-12-31T15:05:28.777Z_

Evidence:
- src/lib/watch/parts.ts
- scripts/export-model.mjs
- src/components/three/RolexScene.tsx
- src/components/three/ModelLoader.tsx
- src/lib/store.ts
- src/app/page.tsx

## forma-ai-service CAD model pipeline (verified 2027-01-01)

- The shipped watch GLB is now generated from the forma-ai-service CAD pipeline (https://github.com/andreyka/forma-ai-service), run locally **without Docker and without a Google API key** (the Gemini Designer/Coder agents are not used; only its build123d runtime + `tools/security.py` `validate_code` are reused).
- Layout: `temp/forma-ai-service/` (clone, temp only), `temp/forma-venv/` (Python 3.13 venv with build123d 0.10.0 + cadquery-ocp 7.8.1.1), `temp/forma-watch/submariner_build123d.py` (parametric CAD model in mm — revolve/extrude/boolean solids, 43 labelled parts, `result` + `PARTS` + `PIVOTS`), `temp/forma-watch/run_cad.py` (validates with the service's `validate_code`, execs the script, tessellates each part to `temp/forma-watch/cad_parts.json` in cm), `scripts/import-forma-cad.mjs` (`npm run model:cad` → welds CAD vertices, 30° creased normals, planar UVs for DialBase/DialTypography/BezelMarkings/DateWheel/MainPlate, named glTF materials, meshopt compress → `public/models/rolex-submariner.glb`, 43 meshes, 122,861 tris, ~1.05 MB).
- Regenerate: `temp/forma-venv/Scripts/python.exe temp/forma-watch/run_cad.py` then `npm run model:cad`. The CAD script is authored in the repo's `*.py.txt` and copied to `*.py` because the workspace file tools refuse creating `.py` in this Node project (Python use was explicitly authorised by the operator for this pipeline only).
- **Pivot rule (bug fixed 2027-01-01):** for rotating parts the pivot offset must live on ONE node only — a pivot *group* (HourHand, MinuteHand, SecondHand, Gear1..6, Rotor, BalanceWheel) carries the position and its child meshes stay local; a pivot *leaf* (DateWheel) carries the position itself. Double-counting it (group + leaf) put the rotor ring at z≈0.275 cm on top of the dial (0.264) and hid the dial behind white steel.
- Because CAD meshes carry no texture coordinates, the steel materials no longer bind the brushed roughnessMap (anisotropic roughness only); `makeBrushedTexture` was removed.

_Recorded by Studio run `6b375e629016c007d16400e7` · verified_change · 2027-01-01T08:36:52.431Z_

Evidence:
- temp/forma-watch/run_cad.py
- temp/forma-watch/submariner_build123d.py
- scripts/import-forma-cad.mjs
- public/models/rolex-submariner.glb

## CAD detail + PBR texture pass (verified 2027-01-01)

- **Geometry:** the build123d model now adds `BezelPip` (lume triangle at 12 on the bezel), `CrownEmblem` (coronet on the crown face), `Screws` (10 slotted bridge screws) → 46 meshes, 139,797 tris, GLB 1.81 MB. Tessellation tightened to 0.028 mm / 0.13 rad (links 0.075 / 0.26) with `DETAIL_TOLERANCE` overrides in `run_cad.py` so tiny parts (Hairspring, emblems, balance, hour hand, lugs, case back, guards) do not dominate the triangle budget.
- **Lume visibility rule:** lume slabs must sit proud of their steel frames. Marker lume is now `DIAL_Z + DIAL_T + 0.05` with 0.42 mm thickness (top 3.15 mm vs frame 3.13 mm); second-hand lume at `SEC_Z + 0.08`. Previously the marker lume was fully embedded in the solid frame and never rendered.
- **UVs:** `scripts/import-forma-cad.mjs` now gives every mesh UVs — planar colour-map UVs for DialBase/DialTypography/BezelMarkings/DateWheel/MainPlate, radial local-pivot UVs for GearMesh*/BalanceBody/Hairspring/RotorWeight, box-projected tiling UVs (`UV_TILE` per material, cm per tile) for all other parts. 46/46 meshes carry TEXCOORD_0.
- **Procedural PBR maps:** new `src/lib/watch/maps.ts` (`createWatchMaps(size)`) builds tileable DataTextures: normal + roughness pairs for polished (hairline scratches), satin/brushed (directional brushing), ceramic + lume (micro grain), dial (sunburst), movement bridge/rotor (Côtes de Genève), gears/balance (circular graining), main plate (perlage). `materials.ts` binds normalMap + roughnessMap with roughness divided by the map mean; map size 512 (high) / 256 (medium) / skipped (low). `makeLumeTexture` in `textures.ts` adds the granular Chromalight albedo/emissive map.
- Verified via preview: front studio render shows dark dial with textured steel; lume night shows all markers, hands and the bezel pip glowing; daylight front is balanced; no console errors.

_Recorded by Studio run `6b37612e9016c007d16400ef` · verified_change · 2027-01-01T08:51:19.754Z_

Evidence:
- src/lib/watch/maps.ts
- src/lib/watch/materials.ts
- scripts/import-forma-cad.mjs
- temp/forma-watch/run_cad.py
- temp/forma-watch/submariner_build123d.py

## Interior movement rework + blur/ROLEX fixes (verified 2027-01-01)

- **Movement geometry was broken and is now re-laid out:** the balance wheel sat off the watch at (−68, −50) mm (10× the intended pivot), the rotor was on the dial side (z +1.3 mm), and the solid main plate faced the back camera — the "movement" view showed a blank disc. New stack (mm, viewed from the case back, −Z): half-moon rotor −2.98..−2.56 · bridges −2.52..−1.97 (skeletonised bars + barrel ring + balance cock) · jewels/chatons/screws proud of bridges · balance −2.22 · gear train −1.97..−1.50 (centre/third/fourth/escape/barrel/crown wheel, spoke windows) · main plate −1.52..−0.97. Added PalletFork, Chatons, plus new material slots `screw_blued`, `chaton_gold`, `balance_gilt`, `hairspring_blued` (materials.ts + importer `materialFor`).
- Pivots: Gear1..6, Rotor (ROTOR_Z), BalanceWheel (BAL_X, BAL_Y, BAL_Z) updated in PIVOTS; `explode.ts` adds a Rotor channel (offset z −0.3) so the oscillating weight floats off in exploded view.
- **Interior focus state (`interiorFocus` in store)**: true in inspect `view=movement` (also auto-enables exploded) and in story phase 3. RolexModel hides CaseBack + Bracelet while it is true; StudioLighting fades in a case-back-side rig (directional 1.3 + two point lights 2.6 / 2.0) and the Environment gains a rear softbox lightformer (1.15) + rear circle (1.35). Movement materials got lower envMapIntensity (1.0–1.15) and higher roughness to stop polished bridges/rotor blowing out (white pixels 25.9% → 1.4%).
- Camera: `INSPECT_VIEWS.movement` = pos [−2.4, −1.4, −8.6] target [0, 0.32, −1.15]; story keyframe p=0.6 = pos [−3.6, −2.0, −9.2] target [0, 0.3, −1.15] (watch floats at y≈+0.34, so targets include it).
- **Blur root cause:** `DepthOfField` was given normalised focus values (0.012) but postprocessing's CoC material takes WORLD units, and bokehScale 2.6 was applied permanently. PostProcessing.tsx now sets `dof.cocMaterial.focusDistance = camera distance`, `focusRange = max(1.6, dist*0.55)`, and bokehScale only ramps to 4.0 in the story macro chapter (0 otherwise).
- **ROLEX print:** makeDialPrintTexture enlarged (ROLEX 0.1R, SUBMARINER 0.088R, weight 700, near-white, emissive 0.18 on dial_print), re-spaced so the block stays below 0.7R (12 o'clock marker starts at 0.75R), and dial_print raised to DIAL_Z+DIAL_T+0.03 mm in CAD. Crystal envMapIntensity 1.25→0.8. Verified readable in the daylight front render.
- Final asset: 48 meshes, 149,265 tris, 1.96 MB GLB. CAD run uses DETAIL_TOLERANCE overrides for Chatons/Jewels/BalanceBody/Screws/PalletFork/RotorWeight (Chatons alone was 131k tris otherwise).

_Recorded by Studio run `6b376af69016c007d1640102` · verified_change · 2027-01-01T09:18:06.398Z_

Evidence:
- temp/forma-watch/submariner_build123d.py
- scripts/import-forma-cad.mjs
- src/lib/watch/materials.ts
- src/components/three/StudioLighting.tsx
- src/components/three/PostProcessing.tsx
- src/components/three/RolexModel.tsx

## Hotspot data split out of the R3F module (verified 2027-01-01)

- `HotspotOverlay.tsx` (DOM, imported by `page.tsx`) used to import `HOTSPOTS/hotspotScreen/hotspotsVisible` from `src/components/three/WatchHotspots.tsx`, which imports `@react-three/fiber` + `three` — so three.js was pulled into the initial page chunk (defeating the `dynamic()` import of `RolexScene`) and a stale Turbopack R3F chunk produced "module factory is not available" (`next/dist/build/polyfills/process.js`).
- Fix: hotspot anchors, the screen-space buffer and `hotspotsVisible()` now live in `src/lib/hotspots.ts` (no three/R3F imports); `WatchHotspots.tsx` imports and re-exports them and keeps only the `useFrame` projection. Regression test in `tests/unit/hotspots.test.ts` asserts the module stays renderer-free.
- Dev-only Turbopack warning "Persisting failed … user-mapped section open" after deleting `.next` while a node process still mapped files: stop preview → remove `.next` → start preview.

_Recorded by Studio run `6b37a88c9016c007d1640143` · verified_change · 2027-01-01T13:32:34.463Z_

Evidence:
- src/lib/hotspots.ts
- src/components/three/WatchHotspots.tsx
- src/components/ui/HotspotOverlay.tsx
- tests/unit/hotspots.test.ts
