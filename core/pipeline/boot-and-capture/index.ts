import { join } from "node:path";
import { runOnce, startServer } from "./boot";
import { type CaptureBundle, captureBundle, writeBundle } from "./capture";
import { type DetectResult, detectFramework } from "./detect";
import { writeStubEnv } from "./env";
import { discoverRoutes, prioritize } from "./routes";

type ProgressFn = (message: string) => Promise<void> | void;

export type AppBundle = CaptureBundle & {
  bundleDir: string; // absolute path on disk
  detect: DetectResult;
};

const pickPort = (): number => {
  // Random high port in [40000, 49999] to dodge the worker's own services.
  return 40000 + Math.floor(Math.random() * 10000);
};

export const bootAndCapture = async (params: {
  repoPath: string;
  workspaceDir: string;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
  installTimeoutMs?: number;
  buildTimeoutMs?: number;
}): Promise<AppBundle | null> => {
  const {
    repoPath,
    workspaceDir,
    signal,
    onProgress,
    installTimeoutMs = 240_000,
    buildTimeoutMs = 240_000,
  } = params;
  const log = async (msg: string) => {
    if (onProgress) await onProgress(msg);
  };
  const bundleDir = join(workspaceDir, "app-bundle");

  if (process.env.KEYNOTER_BOOT_CAPTURE !== "true") {
    await log("skipped (KEYNOTER_BOOT_CAPTURE != 'true')");
    return null;
  }

  try {
    await log("detecting framework");
    const det = await detectFramework(repoPath);
    if (det.framework === "unknown") {
      await log(`no recognized framework; skipping`);
      return null;
    }
    await log(`framework=${det.framework} pm=${det.packageManager}`);

    const envKeys = await writeStubEnv(repoPath);
    await log(`stubbed ${envKeys.length} env vars`);

    await log(`installing (${det.packageManager})`);
    await runOnce({
      cmd: det.install,
      cwd: repoPath,
      timeoutMs: installTimeoutMs,
      label: "install",
      signal,
    });

    if (det.build) {
      await log("building");
      await runOnce({
        cmd: det.build,
        cwd: repoPath,
        timeoutMs: buildTimeoutMs,
        label: "build",
        signal,
      });
    }

    const port = pickPort();
    await log(`starting server on :${port}`);
    const srv = await startServer({
      cmd: det.start,
      cwd: repoPath,
      port,
      bootTimeoutMs: det.serveTimeoutMs,
    });

    try {
      const discovered = await discoverRoutes(repoPath, det.framework);
      const routes = prioritize(discovered, 6);
      await log(`capturing ${routes.length} routes`);
      const bundle = await captureBundle({
        baseUrl: srv.url,
        routes,
        outDir: bundleDir,
      });
      await writeBundle(bundleDir, bundle);
      await log(
        `captured ${bundle.routes.length} routes; primary=${bundle.tokens.primary}`,
      );
      return { ...bundle, bundleDir, detect: det };
    } finally {
      await srv.stop();
    }
  } catch (err) {
    await log(`failed: ${(err as Error).message}`);
    return null;
  }
};
