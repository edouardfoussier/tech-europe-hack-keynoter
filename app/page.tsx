"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function HomePage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: url }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? `Failed (${res.status})`);
        return;
      }
      const { id } = await res.json();
      router.push(`/job/${id}`);
    });
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 px-6">
      <header className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-6xl font-semibold tracking-tight text-slate-100">
          Keynoter
        </h1>
        <p className="max-w-xl text-lg text-slate-400">
          Paste a public GitHub repo. Get back a polished demo video,
          motion-designed from the code itself.
        </p>
      </header>

      <form onSubmit={submit} className="flex w-full max-w-2xl flex-col gap-3">
        <input
          type="url"
          required
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="w-full rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-base text-slate-100 placeholder-slate-500 outline-none focus:border-slate-600"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-slate-100 px-4 py-3 text-base font-medium text-slate-950 transition hover:bg-white disabled:opacity-60"
        >
          {pending ? "Starting…" : "Generate video"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <p className="text-sm text-slate-500">
          Public repos only · ~7–10 min · v0.1 — output isn&apos;t perfect, but
          it&apos;s real.
        </p>
      </form>
    </main>
  );
}
