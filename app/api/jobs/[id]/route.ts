import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, jobs } from "@/core/db";

export const GET = async (
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  const includeStoryboard = new URL(req.url).searchParams
    .get("include")
    ?.split(",")
    .includes("storyboard");
  return NextResponse.json({
    id: job.id,
    repoOwner: job.repoOwner,
    repoName: job.repoName,
    repoUrl: job.repoUrl,
    status: job.status,
    progressMessage: job.progressMessage,
    error: job.error,
    hasVideo: !!job.videoPath,
    createdAt: job.createdAt,
    ...(includeStoryboard ? { storyboard: job.storyboard } : {}),
  });
};
