import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const stubValue = (key: string): string => {
  const k = key.toUpperCase();
  if (k === "NODE_ENV") return "development";
  if (k === "LOG_LEVEL" || k.endsWith("_LOG_LEVEL")) return "info";
  if (k.includes("DATABASE") || k.includes("POSTGRES"))
    return "postgresql://user:pass@localhost:5432/db";
  if (k.includes("REDIS")) return "redis://localhost:6379";
  if (k.endsWith("_URL") || k.includes("URL")) return "http://localhost";
  if (k.includes("PORT")) return "3000";
  if (k.startsWith("NEXT_PUBLIC_")) return "stub";
  if (k.includes("SECRET") || k.includes("TOKEN") || k.includes("KEY"))
    return "sk-stub-keynoter-boot-capture-0000000000000000";
  return "stub";
};

const collectKeys = async (repoPath: string): Promise<string[]> => {
  const proc = Bun.spawn(
    [
      "grep",
      "-rohE",
      "--include=*.ts",
      "--include=*.tsx",
      "--include=*.js",
      "--include=*.jsx",
      "--include=*.mjs",
      "--exclude-dir=node_modules",
      "--exclude-dir=.next",
      "--exclude-dir=.git",
      "--exclude-dir=dist",
      "--exclude-dir=build",
      "process\\.env\\.[A-Z_][A-Z0-9_]+",
      repoPath,
    ],
    { stdout: "pipe", stderr: "ignore" },
  );
  const text = await new Response(proc.stdout).text();
  const keys = new Set<string>();
  for (const line of text.split("\n")) {
    const m = line.match(/process\.env\.([A-Z_][A-Z0-9_]+)/);
    if (m) keys.add(m[1]);
  }
  // Also pull keys from .env.example if present
  try {
    const example = await readFile(join(repoPath, ".env.example"), "utf-8");
    for (const line of example.split("\n")) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]+)\s*=/);
      if (m) keys.add(m[1]);
    }
  } catch {}
  return [...keys];
};

export const writeStubEnv = async (repoPath: string): Promise<string[]> => {
  const keys = await collectKeys(repoPath);
  const lines = keys.map((k) => `${k}=${stubValue(k)}`);
  const path = join(repoPath, ".env.local");
  await writeFile(path, `${lines.join("\n")}\n`, "utf-8");
  return keys;
};
