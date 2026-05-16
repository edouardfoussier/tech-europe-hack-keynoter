import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, jobs } from "@/core/db";
import { abortJob } from "@/core/jobs/cancel-registry";
import { logger } from "@/core/logger";

export const POST = async (
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (job.status === "done" || job.status === "failed") {
    return NextResponse.json({ alreadyTerminal: true });
  }

  const aborted = abortJob(id);
  logger.info(
    { jobId: id, aborted, status: job.status },
    "cancel requested",
  );
  if (!aborted) {
    // Not running on this process (e.g. server restarted while job was queued).
    // Mark it failed so the UI stops polling.
    await db
      .update(jobs)
      .set({
        status: "failed",
        error: { stage: job.status, message: "cancelled (not running)" },
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, id));
  }
  return NextResponse.json({ ok: true });
};
