# CHANGELOG

## v2027.01.01-remediation
- P0: loading state machine (initMachine.ts + useInitController) — loader can no longer hang; WebGL-unavailable, model-error, stalled, watchdog and context-loss paths all reach a usable terminal state.
- P0: static fallback rebuilt — 7 self-rendered views, specs, chapters, retry; self-hosted in public/images/fallback.
- P0: removed mailto:concierge@example.com and showroom-booking copy; footer CTAs now inspect/movement/official site + disclaimer.
- P1: dial (macro) + three-quarter camera presets; deep-link parsing extracted and tested; DOF blur fixed (world-unit focus, off outside macro); dial print enlarged; tiling maps 512→384; GPU disposal + hidden-tab pause.
- Tests: 27 vitest unit tests, 11 Playwright e2e tests against the production build; eslint flat config; new scripts (lint/test/test:e2e/capture:fallback).
- Deployed to existing Vercel project (alias rolex-website-dun.vercel.app), pushed to existing GitHub repo.

## v2026.12.31-kenmark-init
- Initialized brain/ scaffold via kenmark-init wizard.
- KB: created numbered brain/kb/ stubs — refresh with repository inspection.
- Sync mode: stub (brain only; IDE entry files not selected).
- Trackers: brain/issues/INDEX.md and brain/plans/INDEX.md bootstrapped.
