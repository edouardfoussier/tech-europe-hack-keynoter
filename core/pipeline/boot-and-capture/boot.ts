import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export const runOnce = async (params: {
  cmd: string[];
  cwd: string;
  timeoutMs: number;
  env?: Record<string, string>;
  label: string;
  signal?: AbortSignal;
}): Promise<void> => {
  const { cmd, cwd, timeoutMs, env, label, signal } = params;
  if (signal?.aborted) throw new Error("aborted");
  await new Promise<void>((resolve, reject) => {
    const child = spawn(cmd[0], cmd.slice(1), {
      cwd,
      env: { ...process.env, ...env },
      stdio: ["ignore", "inherit", "inherit"],
    });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    const onAbort = () => {
      child.kill("SIGKILL");
      reject(new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    child.on("exit", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with ${code}`));
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(err);
    });
  });
};

export type ServerHandle = {
  url: string;
  stop: () => Promise<void>;
};

const waitForHttp = async (url: string, timeoutMs: number): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2000),
        redirect: "manual",
      });
      // Anything that isn't a connection refused = server up
      if (res.status < 500 || res.status === 503) return;
    } catch (err) {
      lastErr = err;
    }
    await sleep(500);
  }
  throw new Error(
    `Server at ${url} did not respond within ${timeoutMs}ms (last: ${
      lastErr instanceof Error ? lastErr.message : String(lastErr)
    })`,
  );
};

export const startServer = async (params: {
  cmd: string[];
  cwd: string;
  port: number;
  bootTimeoutMs: number;
  env?: Record<string, string>;
}): Promise<ServerHandle> => {
  const { cmd, cwd, port, bootTimeoutMs, env } = params;
  const child = spawn(cmd[0], cmd.slice(1), {
    cwd,
    env: {
      ...process.env,
      ...env,
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
    },
    stdio: ["ignore", "inherit", "inherit"],
    detached: false,
  });

  const url = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(url, bootTimeoutMs);
  } catch (err) {
    child.kill("SIGKILL");
    throw err;
  }

  return {
    url,
    stop: async () => {
      child.kill("SIGTERM");
      // Force after 5s
      await sleep(5000);
      if (!child.killed) child.kill("SIGKILL");
    },
  };
};
