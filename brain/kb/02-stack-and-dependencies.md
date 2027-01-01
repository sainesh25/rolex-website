# Stack and dependencies

Last updated: 2026-12-31
Status: draft

## Confirmed facts

- Project: rolex-website
- Populate after repository inspection.

## Unknowns / documentation gaps

- Run kenmark-init KB scan or update manually after meaningful changes.

## Pinned dependency set (verified 2026-12-31)

- next 16.5.3, react/react-dom 19.3.1, typescript 5.9.3
- three 0.187.0 (pinned: `postprocessing` 6.39.6 requires three >=0.168 <0.188), @types/three 0.187.0
- @react-three/fiber 9.8.2, @react-three/drei 10.7.9, @react-three/postprocessing 3.2.4, postprocessing 6.39.6
- gsap 3.15.1 (ScrollTrigger)
- devDeps for the model pipeline: @gltf-transform/core|extensions|functions 4.5.x, meshoptimizer 1.3.x
- Important environment quirk: `npm config get omit` returns `dev` on this machine, so devDependencies are skipped unless installed with `npm install --include=dev`.
- Scripts: `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`), `export:model` (`node scripts/export-model.mjs`).
- TypeScript config needs `allowImportingTsExtensions` because the watch modules import each other with explicit `.ts` paths (required for Node type-stripping in the export script).

_Recorded by Studio run `6b366a80c618fb42f0aabaac` · discovery · 2026-12-31T15:05:35.941Z_

Evidence:
- package.json
- tsconfig.json
- node_modules/three/package.json
