# Infra and deployment

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## Vercel + GitHub publishing (verified 2027-01-01)

- GitHub: public repo https://github.com/sainesh25/rolex-website, branch `main`, created with `gh` (default account sainesh25). All commits authored/committed by sainesh25 <patilsainesh25@gmail.com> (global git identity; the repo-local placeholder identity from Studio init was removed, and the scaffold root commit was re-authored with --reset-author while the repo had no remote).
- Vercel: project `sainesh25s-projects/rolex-website`, production URL https://rolex-website-dun.vercel.app (deployed with `npx vercel@latest deploy --prod --yes` using VERCEL_TOKEN). The GitHub repo is connected to the Vercel project.
- `.vercelignore` is required: the Vercel CLI uploads the whole folder (it ignored `.gitignore` and tried 326 MB → "File size limit exceeded (100 MB)"). It excludes node_modules, .next, temp (forma-ai-service clone + venv), .kenmark-studio, .agents, brain, cache, .git.
- Vercel builds with pnpm 10 (from pnpm-lock.yaml) — strict node_modules layout, so transitive deps (e.g. three-stdlib) are not importable. Avoid phantom imports; CameraController derives the OrbitControls ref type via `ComponentRef<typeof OrbitControls>` instead.

_Recorded by Studio run `6b37891b9016c007d164011d` · verified_change · 2027-01-01T11:15:07.565Z_

Evidence:
- .vercelignore
- .gitignore
- src/components/three/CameraController.tsx
- https://rolex-website-dun.vercel.app

## Production remediation redeploy (verified 2027-01-01)

- Production redeployed with `npx vercel@latest deploy --prod --yes` (project `sainesh25s-projects/rolex-website`, alias https://rolex-website-dun.vercel.app preserved). Current production deployment: rolex-website-isocp2xou-sainesh25s-projects.vercel.app; previous known-good rollback target: rolex-website-oaze7lxce-sainesh25s-projects.vercel.app.
- A Vercel preview (rolex-website-oj56l6pqe-…) was built and verified first; preview URLs sit behind Vercel Deployment Protection, use `vercel curl` to check them.
- Vercel installs from `pnpm-lock.yaml` (pnpm 10). After adding devDeps (vitest, @playwright/test, eslint, eslint-config-next) the Studio preview manager regenerated the lockfile; it is committed in sync with package.json. `npm install --include=dev` is needed locally because npm config `omit=dev` on this machine.
- `.vercelignore` also excludes tests/, test-results/, playwright-report/, playwright.config.ts, vitest.config.mts, eslint.config.mjs.
- Production verification (Playwright + SwiftShader): `/` with WebGL → INTERACTIVE_READY, canvas present, loader removed from DOM, 0 mailto links, official rolex.com link present; `?mode=inspect&env=emerald&view=movement` → configurator + exploded pressed; WebGL disabled → FALLBACK_READY, reason no-webgl, fallback rendered with self-hosted front.jpg loaded, loader gone, page scrolls.

_Recorded by Studio run `6b378d399016c007d1640128` · verified_change · 2027-01-01T13:05:49.338Z_

Evidence:
- vercel deploy --prod output (rolex-website-isocp2xou)
- temp/verify-prod.mjs
- temp/verification/after-prod/
