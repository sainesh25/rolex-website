import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

function resolveManagedTurbopackRoot(appDir: string): string {
  const parentName = path.basename(path.dirname(appDir));
  if (parentName === "apps" || parentName === "packages") {
    const workspaceRoot = path.dirname(path.dirname(appDir));
    if (
      fs.existsSync(path.join(workspaceRoot, "pnpm-workspace.yaml")) ||
      fs.existsSync(path.join(workspaceRoot, "turbo.json"))
    ) {
      return workspaceRoot;
    }
  }
  return appDir;
}

const turbopackRoot = resolveManagedTurbopackRoot(projectRoot);

const nextConfig: NextConfig = {
  basePath: process.env.STUDIO_PREVIEW_BASE_PATH || "",

  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    ...(process.env.STUDIO_APP_URL ? [new URL(process.env.STUDIO_APP_URL).host] : []),
  ],

  // Managed projects live under Kenmark Studio workspace/ — pin Turbopack root here
  // so Next.js does not climb to the Studio repo and load its src/proxy.ts.
  turbopack: {
    root: turbopackRoot,
  },
  outputFileTracingRoot: turbopackRoot,

  reactStrictMode: true,
  transpilePackages: ["three"],
  experimental: {
    optimizePackageImports: ["@react-three/drei", "gsap"],
  },
};

export default nextConfig;
