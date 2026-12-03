"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useDrawerReveal } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  DrilldownResponse,
  OverviewMetricCard,
} from "@/types/sap-overview";

interface MetricDrilldownDrawerProps {
  metric: OverviewMetricCard | null;
  onClose: () => void;
}

export function MetricDrilldownDrawer({
  metric,
  onClose,
}: MetricDrilldownDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<DrilldownResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useDrawerReveal(panelRef, backdropRef, Boolean(metric));

  const fetchDrilldown = useCallback(
    async (metricKey: string, query: string, signal?: AbortSignal) => {
      try {
        const params = new URLSearchParams({ metric: metricKey });
        if (query.trim()) params.set("q", query.trim());

        const res = await fetch(`/api/overview/drilldown?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const payload = (await res.json()) as DrilldownResponse & {
          error?: string;
        };

        if (!res.ok) {
          return {
            ok: false as const,
            aborted: false as const,
            error: payload.error ?? "Gagal memuat daftar data dari SAP.",
          };
        }
        return { ok: true as const, payload };
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return { ok: false as const, aborted: true as const };
        }
        return {
          ok: false as const,
          aborted: false as const,
          error: "Gagal menghubungi server aplikasi.",
        };
      }
    },
    []
  );

  // Reset state saat metric berubah
  const activeKey = metric?.key ?? null;
  useEffect(() => {
    if (!activeKey) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setErrorMsg(null);
      void fetchDrilldown(activeKey, searchQuery, controller.signal).then(
        (res) => {
          if (controller.signal.aborted) return;
          if (res.ok) {
            setData(res.payload);
          } else if (!res.aborted) {
            setData(null);
            setErrorMsg(res.error ?? "Gagal memuat daftar data dari SAP.");
          }
          setLoading(false);
        }
      );
    }, searchQuery ? 220 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeKey, fetchDrilldown, searchQuery]);

  useEffect(() => {
    if (!metric) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [metric, onClose]);

  if (!metric) return null;

  return (
    <div
      ref={backdropRef}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drilldown-drawer-title"
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-4xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#0D0D0F]"
      >
        {/* Header Drawer */}
        <div className="flex items-start justify-between border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
          <div>
            <div className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
              Tabel {metric.tableName} · Total {metric.total.toLocaleString("id-ID")}
            </div>
            <h2
              id="drilldown-drawer-title"
              className="mt-0.5 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              {data?.title ?? metric.label}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Bar Inline */}
        <div className="border-b border-zinc-200 px-6 py-3 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50/70 px-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
            <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cari kode atau nama di ${metric.tableName}...`}
              className="h-8 w-full bg-transparent text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            {loading && (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-zinc-400" />
            )}
            {searchQuery && !loading && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-[11px] text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Tabel Data */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {errorMsg ? (
            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-4 py-3 text-xs text-rose-600 dark:border-white/[0.06] dark:text-rose-400">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
              <span>{errorMsg}</span>
            </div>
          ) : !data && loading ? (
            <div className="py-16 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Memuat data dari SQL Server SAP...
            </div>
          ) : data && data.rows.length === 0 ? (
            <div className="py-16 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Tidak ada data yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : data ? (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-white/[0.06]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-zinc-400">
                  <tr>
                    {data.columns.map((col) => (
                      <th
                        key={col.key}
                        className={cn(
                          "px-3.5 py-2.5",
                          col.align === "right" && "text-right"
                        )}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                  {data.rows.map((row, rowIdx) => (
                    <tr
                      key={rowIdx}
                      className="transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                    >
                      {data.columns.map((col) => {
                        const raw = row[col.key];
                        const val =
                          raw === null || raw === undefined ? "—" : String(raw);

                        if (col.isStatus) {
                          const isPositive = val === "Aktif";
                          return (
                            <td key={col.key} className="px-3.5 py-2.5 whitespace-nowrap">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 text-[11px]",
                                  isPositive
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-zinc-500 dark:text-zinc-400"
                                )}
                              >
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 rounded-full",
                                    isPositive
                                      ? "bg-emerald-500"
                                      : val === "Terkunci"
                                        ? "bg-rose-500"
                                        : "bg-zinc-400 dark:bg-zinc-600"
                                  )}
                                />
                                {val}
                              </span>
                            </td>
                          );
                        }

                        return (
                          <td
                            key={col.key}
                            className={cn(
                              "px-3.5 py-2.5 text-zinc-700 dark:text-zinc-200",
                              col.mono && "font-mono tabular-nums",
                              col.align === "right" && "text-right"
                            )}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-200 px-6 py-3 text-xs dark:border-white/[0.06]">
          <span className="tabular-nums text-zinc-400 dark:text-zinc-500">
            {data
              ? data.truncated
                ? `Menampilkan ${data.totalMatched} baris teratas (gunakan pencarian untuk menyaring lebih spesifik)`
                : `Menampilkan ${data.totalMatched} baris`
              : "—"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.05]"
          >
            Tutup · Esc
          </button>
        </div>
      </div>
    </div>
  );
}
