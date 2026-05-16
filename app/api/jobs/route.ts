import { NextResponse } from "next/server";
import { z } from "zod";
import { createJob, runJob } from "@/core/jobs/orchestrator";

const BodySchema = z.object({
  repoUrl: z.string().url(),
  force: z.boolean().optional(),
});

export const POST = async (req: Request) => {
  const body = BodySchema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: body.error.message }, { status: 400 });
  }
  try {
    const job = await createJob(body.data.repoUrl, {
      reuseCache: !body.data.force,
    });
    const cached = job.status === "done";
    if (!cached) {
      runJob(job.id).catch(() => {
        // orchestrator handles its own errors; no-op
      });
    }
    return NextResponse.json({ id: job.id, cached });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 400 },
    );
  }
};
