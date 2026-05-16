import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

export type ClonedRepo = {
  owner: string;
  name: string;
  url: string;
  localPath: string;
};

export const parseGithubUrl = (
  url: string,
): { owner: string; name: string } | null => {
  const normalized = url.trim().replace(/\.git$/, "");
  const match = normalized.match(
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s?#]+)/i,
  );
  if (!match) return null;
  return { owner: match[1], name: match[2] };
};

const run = (cmd: string, args: string[], cwd?: string) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with ${code}`));
    });
  });

export const cloneRepo = async (params: {
  url: string;
  workspaceDir: string;
}): Promise<ClonedRepo> => {
  const parsed = parseGithubUrl(params.url);
  if (!parsed) throw new Error(`Invalid GitHub URL: ${params.url}`);

  const localPath = join(params.workspaceDir, "source");
  await mkdir(params.workspaceDir, { recursive: true });
  await run("git", [
    "clone",
    "--depth",
    "1",
    `https://github.com/${parsed.owner}/${parsed.name}.git`,
    localPath,
  ]);

  return {
    owner: parsed.owner,
    name: parsed.name,
    url: `https://github.com/${parsed.owner}/${parsed.name}`,
    localPath,
  };
};
