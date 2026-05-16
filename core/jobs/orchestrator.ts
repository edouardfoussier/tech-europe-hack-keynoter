import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { and, desc, eq, isNotNull, ne } from "drizzle-orm";
import { db, jobs, type JobStatus } from "@/core/db";
import { logger, withLogContext } from "@/core/logger";
import { writeWorkspaceAgentsMd } from "@/core/pipeline/agents-md";
import { analyzeRepo } from "@/core/pipeline/analyze";
import { cloneRepo, parseGithubUrl } from "@/core/pipeline/clone";
import { renderVideo } from "@/core/pipeline/render";
import { registerJob, unregisterJob } from "./cancel-registry";

const WORKSPACES_DIR = resolve(process.env.WORKSPACES_DIR ?? "./workspaces");

const update = async (
  jobId: string,
  patch: Partial<{
    status: JobStatus;
    progressMessage: string;
    storyboard: unknown;
    videoPath: string;
    codexThreadId: string;
    error: { stage: string; message: string };
  }>,
) => {
  await db
    .update(jobs)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(jobs.id, jobId));
};

const findPriorThreadId = async (
  repoUrl: string,
  excludeJobId: string,
): Promise<string | null> => {
  const rows = await db
    .select({ id: jobs.codexThreadId })
    .from(jobs)
    .where(
      and(
        eq(jobs.repoUrl, repoUrl),
        ne(jobs.id, excludeJobId),
        isNotNull(jobs.codexThreadId),
      ),
    )
    .orderBy(desc(jobs.updatedAt))
    .limit(1);
  return rows[0]?.id ?? null;
};

const isAbort = (e: unknown): boolean => {
  if (e instanceof Error)
    return e.name === "AbortError" || e.message === "aborted";
  return false;
};

export const runJob = (jobId: string): Promise<void> =>
  withLogContext({ jobId }, async () => {
    const ac = registerJob(jobId);
    const signal = ac.signal;
    const t0 = Date.now();
    logger.info("job started");
    let stage: "clone" | "analyze" | "render" = "clone";
    try {
      const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
      if (!job) throw new Error(`Job ${jobId} not found`);

      const workspaceDir = join(WORKSPACES_DIR, jobId);
      await mkdir(workspaceDir, { recursive: true });

      // clone
      stage = "clone";
      const t1 = Date.now();
      await update(jobId, {
        status: "cloning",
        progressMessage: "Cloning repository…",
      });
      const repo = await cloneRepo({
        url: job.repoUrl,
        workspaceDir,
        signal,
      });
      // Drop an AGENTS.md alongside the source — Codex auto-loads it.
      await writeWorkspaceAgentsMd(workspaceDir);
      logger.info(
        { stage, durationMs: Date.now() - t1, owner: repo.owner, name: repo.name },
        "clone done",
      );

      // analyze
      stage = "analyze";
      const t2 = Date.now();
      const resumeThreadId = await findPriorThreadId(job.repoUrl, jobId);
      await update(jobId, {
        status: "analyzing",
        progressMessage: resumeThreadId
          ? "Resuming previous analysis…"
          : "Codex is reading the repo…",
      });
      const { storyboard, threadId } = await withLogContext({ stage }, () =>
        analyzeRepo({
          repoUrl: repo.url,
          repoLocalPath: repo.localPath,
          workspaceDir,
          resumeThreadId,
          signal,
          onProgress: (message) => update(jobId, { progressMessage: message }),
        }),
      );
      logger.info(
        {
          stage,
          durationMs: Date.now() - t2,
          resumed: !!resumeThreadId,
          sceneCount: storyboard.scenes.length,
          totalFrames: storyboard.scenes.reduce(
            (a, s) => a + s.durationInFrames,
            0,
          ),
          title: storyboard.projectTitle,
          threadId,
        },
        "analyze done",
      );
      await update(jobId, {
        storyboard,
        codexThreadId: threadId ?? undefined,
        progressMessage: `${storyboard.scenes.length} scenes generated, rendering…`,
      });

      // render
      stage = "render";
      const t3 = Date.now();
      await update(jobId, { status: "rendering" });
      const videoPath = await renderVideo({ workspaceDir, storyboard, signal });
      logger.info({ stage, durationMs: Date.now() - t3, videoPath }, "render done");

      await update(jobId, {
        status: "done",
        progressMessage: "Done",
        videoPath,
      });
      logger.info({ totalMs: Date.now() - t0 }, "job done");
    } catch (e) {
      if (signal.aborted || isAbort(e)) {
        logger.warn({ stage }, "job cancelled");
        await update(jobId, {
          status: "failed",
          error: { stage, message: "cancelled" },
        });
      } else {
        const message = e instanceof Error ? e.message : String(e);
        const stack = e instanceof Error ? e.stack : undefined;
        logger.error({ stage, err: message, stack }, "job failed");
        await update(jobId, {
          status: "failed",
          error: { stage, message },
        });
      }
    } finally {
      unregisterJob(jobId);
    }
  });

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
  logger.info(
    { jobId: row.id, owner: row.repoOwner, name: row.repoName },
    "job created",
  );
  return row;
};
