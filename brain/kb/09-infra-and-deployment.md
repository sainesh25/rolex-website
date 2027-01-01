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
