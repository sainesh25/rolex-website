# Testing and quality

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## Test & verification toolchain (verified 2027-01-01)

- Scripts: `npm run lint` (eslint .), `npm run typecheck` (tsc --noEmit), `npm run test` / `npm run test:unit` (vitest run), `npm run test:e2e` (playwright test), `npm run build`, `npm run start`, `npm run capture:fallback`.
- Unit (tests/unit, 27 tests): initMachine transitions + terminal protection + watchdog timers (fake timers); watch hand math, 1/8s sweep, minute continuity, date rollover; storyExplode monotonic forward/back; exploded reassembly exactness; parseDeepLink; camera preset distance guards; environment completeness; store fallback→story reset.
- E2E (tests/e2e/app.spec.ts, 11 tests against `next start` on port 3200, SwiftShader WebGL): hero reaches INTERACTIVE_READY and loader removed; scroll story forward through 7 chapters and reverse; inspection controls (dial view, exploded, night, emerald, bezel, time slider, reset, exit, keyboard I/Esc); movement deep link; 1920/1440/1024/390/360 viewports with no horizontal overflow + ≥40px chips on mobile; WebGL disabled → FALLBACK_READY, gallery switch, image loads, no mailto, retry; model URL aborted; invalid GLB; stalled GLB (watchdog, 14s); WebGL context loss → terminal usable state.
- Playwright config starts its own server (`npm run start -- -p 3200`, reuseExistingServer true). IMPORTANT: always `npm run build` (clean `.next`) before e2e — a server started against a mid-rebuild `.next` returns 500 on chunks and every test times out at INTERACTIVE_READY.
- eslint.config.mjs disables React Compiler rules (react-hooks/immutability, refs, purity, set-state-in-effect) because R3F drives Three.js imperatively in useFrame; all other eslint-config-next rules stay on.
- Screenshot evidence: temp/verification/before (production baseline), temp/verification/after (local prod build), temp/verification/after-prod (live production). temp/ is gitignored.

_Recorded by Studio run `6b378d399016c007d1640128` · verified_change · 2027-01-01T13:05:49.350Z_

Evidence:
- tests/unit/initMachine.test.ts
- tests/unit/watch.test.ts
- tests/e2e/app.spec.ts
- playwright.config.ts
- vitest.config.mts
- eslint.config.mjs
