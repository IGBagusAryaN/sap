"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { P2PDocumentType, TracerSearchMode } from "@/types/sap-tracer";

interface TracerSearchBarProps {
  mode: TracerSearchMode;
  docType: P2PDocumentType;
  query: string;
  loading: boolean;
  onModeChange: (mode: TracerSearchMode) => void;
  onDocTypeChange: (docType: P2PDocumentType) => void;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
  onReset: () => void;
}

const DOC_TYPE_OPTIONS: Array<{ value: P2PDocumentType; label: string }> = [
  { value: "PR", label: "PR · OPRQ" },
  { value: "PO", label: "PO · OPOR" },
  { value: "GRPO", label: "GRPO · OPDN" },
  { value: "AP_INVOICE", label: "A/P Invoice · OPCH" },
];

export function TracerSearchBar({
  mode,
  docType,
  query,
  loading,
  onModeChange,
  onDocTypeChange,
  onQueryChange,
  onSubmit,
  onReset,
}: TracerSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleSlashFocus = (event: KeyboardEvent) => {
      if (event.key !== "/") return;
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (isTyping) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", handleSlashFocus);
    return () => window.removeEventListener("keydown", handleSlashFocus);
  }, []);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      data-gsap="enter"
      className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-zinc-900/50 md:flex-row md:items-center md:divide-x md:divide-y-0"
    >
      {/* Segmented Mode Pencarian */}
      <div className="flex shrink-0 items-center gap-1 p-1.5">
        <button
          type="button"
          onClick={() => onModeChange("docNum")}
          className={cn(
            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
            mode === "docNum"
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
              : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          )}
        >
          No. Dokumen
        </button>
        <button
          type="button"
          onClick={() => onModeChange("project")}
          className={cn(
            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
            mode === "project"
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
              : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          )}
        >
          Kode Proyek
        </button>
      </div>

      {/* Jenis Dokumen Inline */}
      <div className="shrink-0 px-2 py-1.5 md:py-0">
        <select
          aria-label="Jenis dokumen awal"
          value={docType}
          onChange={(e) => onDocTypeChange(e.target.value as P2PDocumentType)}
          className="h-8 w-full bg-transparent px-1.5 text-xs font-medium text-zinc-900 focus:outline-none dark:text-zinc-100 md:w-40"
        >
          {DOC_TYPE_OPTIONS.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Input Pencarian Inline */}
      <div className="relative flex min-w-0 flex-1 items-center px-3 py-1.5 md:py-0">
        <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
        <input
          ref={inputRef}
          aria-label={
            mode === "docNum" ? "Nomor Dokumen" : "Kode Proyek"
          }
          type="text"
          inputMode={mode === "docNum" ? "numeric" : "text"}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={
            mode === "docNum"
              ? "Ketik Nomor Dokumen (misal 2400125)..."
              : "Ketik Kode Proyek (misal PRJ-2026-01)..."
          }
          className="h-8 w-full bg-transparent px-2.5 font-mono text-xs tabular-nums text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={onReset}
            title="Bersihkan pencarian"
            aria-label="Bersihkan pencarian"
            className="rounded p-1 text-zinc-400 transition-colors hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="hidden shrink-0 font-mono text-[10px] text-zinc-400 dark:text-zinc-600 sm:inline">
            /
          </span>
        )}
      </div>

      {/* Tombol Aksi Utama Monokrom */}
      <div className="shrink-0 p-1.5">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white md:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Melacak
            </>
          ) : (
            "Lacak Alur"
          )}
        </button>
      </div>
    </form>
  );
}
