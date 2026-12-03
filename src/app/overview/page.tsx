"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, RefreshCw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useSapConnection } from "@/components/layout/SapConnectionProvider";
import { MetricDrilldownDrawer } from "@/components/overview/MetricDrilldownDrawer";
import { SapNotConnectedState } from "@/components/ui/SapNotConnectedState";
import { usePageEntrance, useStaggerList } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  OverviewMetricCard,
  SapOverviewResponse,
} from "@/types/sap-overview";

export default function OverviewPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { connected, checking, connectionVersion, openConnectModal } =
    useSapConnection();

  const [data, setData] = useState<SapOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notConnected, setNotConnected] = useState(false);
  const [dbFilter, setDbFilter] = useState("");
  const [selectedMetric, setSelectedMetric] =
    useState<OverviewMetricCard | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);

  usePageEntrance(containerRef);
  useStaggerList(containerRef, '[data-gsap="metric-card"]', [loadVersion]);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/overview", { cache: "no-store" });
      const payload = (await res.json()) as SapOverviewResponse & {
        code?: string;
        error?: string;
      };
      if (res.status === 401 || payload.code === "NOT_CONNECTED") {
        return { ok: false as const, notConnected: true as const };
      }
      if (!res.ok) {
        return {
          ok: false as const,
          notConnected: false as const,
          error: payload.error ?? "Gagal memuat Ringkasan Sistem SAP.",
        };
      }
      return { ok: true as const, payload };
    } catch {
      return {
        ok: false as const,
        notConnected: false as const,
        error: "Tidak dapat menghubungi server aplikasi.",
      };
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setNotConnected(false);
    const res = await fetchOverview();
    if (res.ok) {
      setData(res.payload);
      setLoadVersion((v) => v + 1);
    } else if (res.notConnected) {
      setData(null);
      setNotConnected(true);
    } else {
      setErrorMsg(res.error);
    }
    setLoading(false);
  }, [fetchOverview]);

  useEffect(() => {
    if (checking) return;

    let active = true;
    const timer = setTimeout(() => {
      if (!connected) {
        setData(null);
        setSelectedMetric(null);
        setErrorMsg(null);
        setNotConnected(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      setNotConnected(false);
      setSelectedMetric(null);

      void fetchOverview().then((res) => {
        if (!active) return;
        if (res.ok) {
          setData(res.payload);
          setLoadVersion((v) => v + 1);
        } else if (res.notConnected) {
          setData(null);
          setNotConnected(true);
        } else {
          setErrorMsg(res.error);
        }
        setLoading(false);
      });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [checking, connected, connectionVersion, fetchOverview]);

  const filteredDatabases = useMemo(() => {
    if (!data) return [];
    const q = dbFilter.trim().toLowerCase();
    if (!q) return data.databases;
    return data.databases.filter((db) => db.name.toLowerCase().includes(q));
  }, [data, dbFilter]);

  return (
    <div ref={containerRef} className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Ringkasan Sistem"
        description="Daftar database aktif pada SQL Server serta ringkasan perusahaan, gudang, dan user SAP Business One."
        badge="5 Perusahaan · OWHS · OUSR"
        actions={
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-white/[0.08] dark:bg-zinc-900/50 dark:text-zinc-200 dark:hover:bg-white/[0.05]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Muat Ulang
          </button>
        }
      />

      {notConnected && !loading && (
        <SapNotConnectedState onConnectClick={openConnectModal} />
      )}

      {errorMsg && !notConnected && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs text-rose-600 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-rose-400"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !data && !errorMsg && !notConnected && (
        <div className="rounded-lg border border-zinc-200 bg-white px-5 py-14 text-center text-xs text-zinc-400 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-zinc-500">
          Membaca daftar database dan metrik utama dari SQL Server SAP...
        </div>
      )}

      {data && (
        <>
          {/* 3 Kartu Utama Sejajar (Grid 3 Kolom Simetris) */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Ringkasan Entitas Utama
              </h2>
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Klik kartu untuk melihat daftar lengkap
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {data.metrics.map((metric) => (
                <button
                  key={metric.key}
                  type="button"
                  data-gsap="metric-card"
                  disabled={!metric.available}
                  onClick={() => {
                    if (metric.available) setSelectedMetric(metric);
                  }}
                  className={cn(
                    "group flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-6 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 dark:border-white/[0.06] dark:bg-zinc-900/50",
                    metric.available
                      ? "hover:border-zinc-400 hover:bg-zinc-50/70 dark:hover:border-white/[0.16] dark:hover:bg-white/[0.03]"
                      : "cursor-not-allowed opacity-60"
                  )}
                >
                  <div className="flex w-full items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {metric.label}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                      {metric.tableName}
                    </span>
                  </div>

                  <div className="mt-4 font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50">
                    {metric.available
                      ? metric.total.toLocaleString("id-ID")
                      : "—"}
                  </div>

                  <div className="mt-4 flex w-full items-center justify-between gap-3 border-t border-zinc-200/70 pt-3 text-xs tabular-nums text-zinc-500 dark:border-white/[0.05] dark:text-zinc-400">
                    <span className="truncate">{metric.primaryDetail}</span>
                    {metric.available && (
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 -translate-x-1 text-zinc-400 opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:text-zinc-900 group-hover:opacity-100 dark:text-zinc-400 dark:group-hover:text-zinc-100" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Daftar Database di Server (Grid Rapi + Filter Cepat) */}
          <section data-gsap="enter" className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Database di Server
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                  {data.serverName} · {filteredDatabases.length}/
                  {data.databases.length} DB
                </span>
              </div>

              <div className="flex h-8 w-full items-center gap-2 rounded-md border border-zinc-200 bg-white px-2.5 dark:border-white/[0.08] dark:bg-zinc-900/50 sm:w-56">
                <Search className="h-3 w-3 shrink-0 text-zinc-400 dark:text-zinc-500" />
                <input
                  type="text"
                  aria-label="Filter nama database"
                  value={dbFilter}
                  onChange={(e) => setDbFilter(e.target.value)}
                  placeholder="Filter database..."
                  className="w-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                {dbFilter && (
                  <button
                    type="button"
                    onClick={() => setDbFilter("")}
                    aria-label="Bersihkan filter database"
                    className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-white/[0.06] dark:bg-zinc-900/50">
              {filteredDatabases.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-400 dark:text-zinc-500">
                  Tidak ada database yang cocok dengan &ldquo;{dbFilter}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {filteredDatabases.map((db) => (
                    <div
                      key={db.name}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors",
                        db.isActive
                          ? "border-zinc-900 bg-zinc-50 dark:border-zinc-400/50 dark:bg-white/[0.06]"
                          : "border-zinc-200 bg-transparent dark:border-white/[0.06]"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            db.isActive
                              ? "bg-emerald-500"
                              : "bg-zinc-300 dark:bg-zinc-700"
                          )}
                        />
                        <span
                          title={db.name}
                          className={cn(
                            "truncate font-mono text-[11.5px]",
                            db.isActive
                              ? "font-semibold text-zinc-950 dark:text-zinc-50"
                              : "text-zinc-600 dark:text-zinc-400"
                          )}
                        >
                          {db.name}
                        </span>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 font-mono text-[10px]",
                          db.isActive
                            ? "font-medium text-emerald-600 dark:text-emerald-400"
                            : "text-zinc-400 dark:text-zinc-500"
                        )}
                      >
                        {db.isActive ? "Aktif" : db.state}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {data.databasesRestricted && (
                <p className="mt-3 border-t border-zinc-200 pt-2.5 text-[11px] text-zinc-400 dark:border-white/[0.06] dark:text-zinc-500">
                  Menampilkan database aktif; akses daftar{" "}
                  <code className="font-mono">sys.databases</code> terbatas.
                </p>
              )}
            </div>
          </section>
        </>
      )}

      {/* Drill-Down Drawer */}
      <MetricDrilldownDrawer
        key={selectedMetric?.key ?? "closed"}
        metric={selectedMetric}
        onClose={() => setSelectedMetric(null)}
      />
    </div>
  );
}
