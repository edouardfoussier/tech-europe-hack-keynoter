import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workflow lives inside the keynoter/ repo. Disambiguate Turbopack's root
  // detection (there's also a Bun lockfile at the keynoter root).
  turbopack: {
    root: path.resolve(__dirname),
  },
  serverExternalPackages: [
    "@remotion/renderer",
    "@remotion/bundler",
    "@remotion/cli",
  ],
};

export default nextConfig;
