import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { db, jobs } from "@/core/db";

export const GET = async (
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
  if (!job?.videoPath) {
    return new Response("not found", { status: 404 });
  }

  const { size } = await stat(job.videoPath);
  const stream = createReadStream(job.videoPath);

  return new Response(stream as unknown as ReadableStream, {
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(size),
      "Content-Disposition": `inline; filename="${job.repoOwner}-${job.repoName}.mp4"`,
    },
  });
};
