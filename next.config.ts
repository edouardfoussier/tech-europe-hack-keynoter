import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@remotion/renderer",
    "@remotion/bundler",
    "@remotion/cli",
    "@openai/codex-sdk",
    "@openai/codex",
  ],
};

export default nextConfig;
