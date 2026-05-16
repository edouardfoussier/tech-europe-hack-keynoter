"use client";

import { use, useEffect, useState, useTransition } from "react";

type JobView = {
  id: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  status:
    | "queued"
    | "cloning"
    | "analyzing"
    | "rendering"
    | "done"
    | "failed";
  progressMessage: string | null;
  error: { stage: string; message: string } | null;
  hasVideo: boolean;
};

const POLL_MS = 2000;

export default function JobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [job, setJob] = useState<JobView | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cancelling, startCancel] = useTransition();

  const cancel = () => {
    startCancel(async () => {
      await fetch(`/api/jobs/${id}/cancel`, { method: "POST" });
    });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: id is the loop key
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      const res = await fetch(`/api/jobs/${id}`);
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) return;
      const data: JobView = await res.json();
      if (cancelled) return;
      setJob(data);
      if (data.status !== "done" && data.status !== "failed") {
        setTimeout(tick, POLL_MS);
      }
    };
    tick();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-slate-400">
        Job not found.
      </main>
    );
  }
  if (!job) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-slate-400">
        Loading…
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-col gap-1">
        <a
          href={job.repoUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-slate-400 hover:text-slate-200"
        >
          {job.repoUrl}
        </a>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-100">
          {job.repoOwner}/{job.repoName}
        </h1>
      </header>

      <section className="rounded-md border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">
              Status
            </div>
            <div className="mt-1 font-mono text-lg text-slate-100">
              {job.status}
            </div>
          </div>
          {job.status !== "done" && job.status !== "failed" && (
            <button
              type="button"
              onClick={cancel}
              disabled={cancelling}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-300 transition hover:border-red-500 hover:text-red-300 disabled:opacity-60"
            >
              {cancelling ? "Cancelling…" : "Cancel"}
            </button>
          )}
        </div>
        {job.progressMessage && (
          <div className="mt-3 text-sm text-slate-400">{job.progressMessage}</div>
        )}
        {job.error && (
          <div className="mt-4 rounded bg-red-950 p-3 text-sm text-red-200">
            <div className="font-medium">{job.error.stage}</div>
            <div>{job.error.message}</div>
          </div>
        )}
      </section>

      {job.status === "done" && job.hasVideo && (
        <section className="flex flex-col gap-3">
          <video
            controls
            playsInline
            src={`/api/jobs/${job.id}/video`}
            className="w-full rounded-md bg-black"
          />
          <a
            href={`/api/jobs/${job.id}/video`}
            download={`${job.repoOwner}-${job.repoName}.mp4`}
            className="inline-block w-fit rounded-md bg-slate-100 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-white"
          >
            Download mp4
          </a>
        </section>
      )}
    </main>
  );
}
