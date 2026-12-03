"use client";

import { Database } from "lucide-react";

interface SapNotConnectedStateProps {
  title?: string;
  description?: string;
  onConnectClick: () => void;
}

export function SapNotConnectedState({
  title = "Belum Terhubung ke Database SAP",
  description = "Hubungkan sesi SQL Server SAP Business One terlebih dahulu untuk memuat data secara Read-Only.",
  onConnectClick,
}: SapNotConnectedStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-zinc-200 bg-white px-6 py-14 text-center dark:border-white/[0.06] dark:bg-zinc-900/50">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-400">
        <Database className="h-4 w-4" />
      </div>
      <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        {description}
      </p>
      <button
        type="button"
        onClick={onConnectClick}
        className="mt-5 inline-flex h-8 items-center rounded-md bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
      >
        Hubungkan Database SAP
      </button>
    </div>
  );
}
