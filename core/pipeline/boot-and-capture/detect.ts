import { access, readFile } from "node:fs/promises";
import { join } from "node:path";

export type Framework =
  | "next-app"
  | "next-pages"
  | "vite-react"
  | "vite-vue"
  | "remix"
  | "sveltekit"
  | "astro"
  | "nuxt"
  | "cra"
  | "unknown";

export type DetectResult = {
  framework: Framework;
  packageManager: "bun" | "pnpm" | "npm" | "yarn";
  install: string[];
  build: string[] | null;
  start: string[];
  port: number;
  serveTimeoutMs: number;
};

const exists = async (p: string) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};

const pickPackageManager = async (
  repoPath: string,
): Promise<DetectResult["packageManager"]> => {
  if (await exists(join(repoPath, "bun.lock"))) return "bun";
  if (await exists(join(repoPath, "bun.lockb"))) return "bun";
  if (await exists(join(repoPath, "pnpm-lock.yaml"))) return "pnpm";
  if (await exists(join(repoPath, "yarn.lock"))) return "yarn";
  return "npm";
};

const pmInstall = (pm: DetectResult["packageManager"]) =>
  pm === "bun"
    ? ["bun", "install", "--frozen-lockfile"]
    : pm === "pnpm"
      ? ["pnpm", "install", "--frozen-lockfile"]
      : pm === "yarn"
        ? ["yarn", "install", "--frozen-lockfile"]
        : ["npm", "ci"];

const pmRun = (pm: DetectResult["packageManager"], script: string) =>
  pm === "bun"
    ? ["bun", "run", script]
    : pm === "yarn"
      ? ["yarn", "run", script]
      : [pm, "run", script];

export const detectFramework = async (
  repoPath: string,
): Promise<DetectResult> => {
  const pkgRaw = await readFile(join(repoPath, "package.json"), "utf-8");
  const pkg = JSON.parse(pkgRaw) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    scripts?: Record<string, string>;
  };
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const scripts = pkg.scripts ?? {};
  const pm = await pickPackageManager(repoPath);

  const has = (name: string) => name in deps;
  const hasScript = (name: string) => name in scripts;

  let framework: Framework = "unknown";
  // Dev-mode default ports per framework.
  let port = 3000;

  if (has("next")) {
    framework = (await exists(join(repoPath, "app")))
      ? "next-app"
      : "next-pages";
  } else if (has("@remix-run/dev") || has("@remix-run/react")) {
    framework = "remix";
  } else if (has("@sveltejs/kit")) {
    framework = "sveltekit";
    port = 5173;
  } else if (has("astro")) {
    framework = "astro";
    port = 4321;
  } else if (has("nuxt")) {
    framework = "nuxt";
  } else if (has("vite")) {
    framework = has("vue") ? "vite-vue" : "vite-react";
    port = 5173; // vite dev default
  } else if (has("react-scripts")) {
    framework = "cra";
  }

  // Prefer dev mode for boot-and-capture: lazy-loads routes (a broken /api
  // route won't block the landing page from rendering), and skips a full
  // production build which is the most fragile step on arbitrary repos.
  const startScript = hasScript("dev")
    ? "dev"
    : hasScript("start")
      ? "start"
      : hasScript("preview")
        ? "preview"
        : null;
  if (!startScript) throw new Error("No dev/start/preview script found");
  const start = pmRun(pm, startScript);
  // Only run build if we couldn't get a dev script (some Vite/Astro setups
  // need build → preview).
  const build =
    startScript === "preview" && hasScript("build") ? pmRun(pm, "build") : null;

  return {
    framework,
    packageManager: pm,
    install: pmInstall(pm),
    build,
    start,
    port,
    serveTimeoutMs: 60_000,
  };
};
