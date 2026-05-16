"use client";

import { useState } from "react";
import {
  DisplayTitle,
  Eyebrow,
  PaperPanel,
  SerifEm,
} from "@/components/editorial/editorial";
import { Button } from "@/components/ui/button";

const AVATAR_BASE =
  process.env.NEXT_PUBLIC_ANAM_URL ?? "http://127.0.0.1:9002";
const AVATAR_URL = `${AVATAR_BASE}/embed`;

export default function QAPage() {
  const [open, setOpen] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-16 sm:py-24">
      <header className="flex flex-col gap-5">
        <Eyebrow>Live Q&amp;A · realtime avatar</Eyebrow>
        <DisplayTitle as="h1" size="xl">
          Talk to <SerifEm>Édouard</SerifEm>, live.
        </DisplayTitle>
        <p className="max-w-xl text-base sm:text-lg text-[color:var(--ink-2)] leading-relaxed">
          One click and you&apos;re in a real conversation with the presenter
          — his face, his voice, grounded in everything Keynoter does. Ask the
          pipeline, the stack, the partners, the team. Real-time over WebRTC.
        </p>
      </header>

      {!open ? (
        <PaperPanel className="gap-6">
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full text-2xl"
              style={{ background: "color-mix(in oklab, var(--brand) 12%, transparent)" }}
              aria-hidden
            >
              🎙️
            </div>
            <div className="flex flex-col gap-0.5">
              <p className="font-display text-lg text-[color:var(--ink)]">
                Édouard Foussier
              </p>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                Keynoter co-founder · Paris AI Hackathon · May 2026
              </p>
            </div>
          </div>

          <p className="text-sm text-[color:var(--ink-2)] leading-relaxed">
            Click below to open the live channel. We&apos;ll ask for your mic.
            Édouard answers in his own cloned voice, with a ~1s round-trip.
          </p>

          <div className="flex items-center justify-between gap-4 pt-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              ~1s latency · powered by Anam
            </p>
            <Button
              type="button"
              size="lg"
              className="btn-pill"
              onClick={() => setOpen(true)}
            >
              Connect with Édouard →
            </Button>
          </div>
        </PaperPanel>
      ) : (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Eyebrow>Live with Édouard</Eyebrow>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              End call
            </Button>
          </div>
          <iframe
            title="Live Q&A with Édouard"
            src={AVATAR_URL}
            allow="camera; microphone; autoplay"
            className="h-[720px] w-full rounded-2xl border border-[color:var(--line)] bg-black shadow-lg"
          />
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            Anam spike must be running on{" "}
            <span className="text-[color:var(--ink-2)] normal-case">
              {AVATAR_BASE}
            </span>{" "}
            · see <code className="font-mono">anam-spike/README.md</code>
          </p>
        </section>
      )}
    </main>
  );
}
