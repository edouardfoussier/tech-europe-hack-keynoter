"use client";

import { useState } from "react";

const AVATAR_BASE =
  process.env.NEXT_PUBLIC_ANAM_URL ?? "http://127.0.0.1:9002";
const AVATAR_URL = `${AVATAR_BASE}/embed`;

export default function QAPage() {
  const [open, setOpen] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-[0.16em] text-emerald-400">
          Live Q&amp;A · powered by Anam
        </span>
        <h1 className="text-4xl font-semibold tracking-tight text-slate-100">
          Got questions about Keynoter?
        </h1>
        <p className="max-w-xl text-base text-slate-400">
          Édouard is on call. Click the button, allow your mic, and ask him
          anything live — the pipeline, the partners, the stack, the team.
          Real face, real voice, real-time.
        </p>
      </header>

      {!open ? (
        <section className="flex flex-col items-start gap-6 rounded-md border border-slate-800 bg-slate-900 p-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-2xl">
              🎙️
            </div>
            <div>
              <div className="text-sm font-medium text-slate-200">
                Édouard Foussier — co-founder
              </div>
              <div className="text-xs text-slate-500">
                Built Keynoter at the Paris AI Hackathon · May 2026
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-slate-950" />
            Connect with Édouard
          </button>
          <p className="text-xs text-slate-500">
            ~1s latency · runs through Anam · your face + voice on the avatar
            side, your mic on this side.
          </p>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs uppercase tracking-wide text-slate-500">
              Live with Édouard
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-slate-700 px-3 py-1 text-xs text-slate-400 hover:border-red-500 hover:text-red-300"
            >
              End call
            </button>
          </div>
          <iframe
            title="Live Q&A with Édouard"
            src={AVATAR_URL}
            allow="camera; microphone; autoplay"
            className="h-[760px] w-full rounded-md border border-slate-800 bg-black"
          />
          <p className="text-xs text-slate-500">
            If the avatar doesn&apos;t load, make sure the Anam spike server is
            running on{" "}
            <code className="font-mono text-slate-400">{AVATAR_URL}</code>.
          </p>
        </section>
      )}
    </main>
  );
}
