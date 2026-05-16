import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { db, jobs, type JobStatus } from "@/core/db";
import { analyzeRepo } from "@/core/pipeline/analyze";
import { cloneRepo, parseGithubUrl } from "@/core/pipeline/clone";
import { renderVideo } from "@/core/pipeline/render";

const WORKSPACES_DIR = resolve(process.env.WORKSPACES_DIR ?? "./workspaces");

const update = async (
  jobId: string,
  patch: Partial<{
    status: JobStatus;
    progressMessage: string;
    storyboard: unknown;
    videoPath: string;
    error: { stage: string; message: string };
  }>,
) => {
  await db
    .update(jobs)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(jobs.id, jobId));
};

export const runJob = async (jobId: string): Promise<void> => {
  let stage: "clone" | "analyze" | "render" = "clone";
  try {
    const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
    if (!job) throw new Error(`Job ${jobId} not found`);

    const workspaceDir = join(WORKSPACES_DIR, jobId);
    await mkdir(workspaceDir, { recursive: true });

    // clone
    stage = "clone";
    await update(jobId, { status: "cloning", progressMessage: "Cloning repository…" });
    const repo = await cloneRepo({ url: job.repoUrl, workspaceDir });

    // analyze
    stage = "analyze";
    await update(jobId, {
      status: "analyzing",
      progressMessage: "Codex is reading the repo…",
    });
    const storyboard = await analyzeRepo({
      repoUrl: repo.url,
      repoLocalPath: repo.localPath,
      onProgress: (message) => update(jobId, { progressMessage: message }),
    });
    await update(jobId, {
      storyboard,
      progressMessage: `${storyboard.scenes.length} scenes generated, rendering…`,
    });

    // render
    stage = "render";
    await update(jobId, { status: "rendering" });
    const videoPath = await renderVideo({ workspaceDir, storyboard });

    await update(jobId, {
      status: "done",
      progressMessage: "Done",
      videoPath,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await update(jobId, {
      status: "failed",
      error: { stage, message },
    });
  }
};

export const createJob = async (repoUrl: string) => {
  const parsed = parseGithubUrl(repoUrl);
  if (!parsed) throw new Error("Invalid GitHub URL");
  const [row] = await db
    .insert(jobs)
    .values({
      repoOwner: parsed.owner,
      repoName: parsed.name,
      repoUrl: `https://github.com/${parsed.owner}/${parsed.name}`,
    })
    .returning();
  return row;
};
