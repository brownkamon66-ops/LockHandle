"use client";

import { useEffect, useState } from "react";

type IpHeader = {
  name: string;
  value: string;
};

type IpResponse = {
  ok: boolean;
  ip: string;
  source: string | null;
  headers: IpHeader[];
};

export default function IpPage() {
  const [data, setData] = useState<IpResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/ip");
        const payload = (await response.json()) as IpResponse;
        if (!response.ok) {
          setError(payload?.ip || "Unable to read IP");
          return;
        }
        setData(payload);
      } catch {
        setError("Unable to load IP details.");
      }
    }

    void load();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-violet-400">IP inspector</p>
          <h1 className="mt-2 text-3xl font-semibold">Detected client IP</h1>
          <p className="mt-2 text-slate-400">
            This endpoint reads common proxy and forwarding headers from the incoming request.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-300">
            {error}
          </div>
        ) : !data ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-slate-400">
            Loading request metadata...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/10 p-4">
              <p className="text-sm text-violet-300">Resolved IP</p>
              <p className="mt-2 font-mono text-xl text-white">{data.ip || "No IP detected"}</p>
              <p className="mt-2 text-sm text-slate-400">Source header: {data.source || "none"}</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h2 className="text-lg font-semibold">Header candidates</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                {data.headers.length ? (
                  data.headers.map((entry) => (
                    <li key={entry.name} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                      <span className="font-semibold text-white">{entry.name}</span>: {entry.value}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No forwarding headers were present.</li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
