import next from "eslint-config-next";

/**
 * Next's config ships the React Compiler lint rules. This app drives Three.js
 * through react-three-fiber, where per-frame code must mutate scene objects,
 * uniforms and materials inside useFrame/effects — the exact imperative model
 * those rules flag. They are disabled; every other Next rule stays on.
 */
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "temp/**",
      "public/**",
      "scripts/**",
      "next-env.d.ts",
      ".vercel/**",
    ],
  },
  ...next,
  {
    rules: {
      // Locally stored static JPEGs are rendered with plain <img> on purpose.
      "@next/next/no-img-element": "off",
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default config;
