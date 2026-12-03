"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowUpDown, Eye, Filter, Loader2, Search, X } from "lucide-react";
import { useSapConnection } from "@/components/layout/SapConnectionProvider";
import {
  RuleDetailDrawer,
  type SelectedRuleItem,
} from "@/components/rules/RuleDetailDrawer";
import { SapNotConnectedState } from "@/components/ui/SapNotConnectedState";
import {
  MOTION_DURATION,
  MOTION_EASE,
  prefersReducedMotion,
} from "@/lib/gsap/motion";
import { cn } from "@/lib/utils/cn";
import type {
  SapRulesExploreResponse,
  StoredProcedureRule,
} from "@/types/sap-rules";

type RulesTab = "sp" | "views" | "fms";
type SortOption = "core_first" | "name_asc" | "name_desc" | "modified_desc";
type ModuleFilterOption =
  | "all"
  | "purchasing"
  | "sales"
  | "inventory_production"
  | "finance";

const MAX_TABLE_TAGS = 4;

function matchesModuleFilter(
  detectedModules: string[],
  filter: ModuleFilterOption
): boolean {
  if (filter === "all") return true;
  if (detectedModules.length === 0) return false;

  if (filter === "purchasing") {
    return detectedModules.includes("Pembelian");
  }
  if (filter === "sales") {
    return detectedModules.includes("Penjualan");
  }
  if (filter === "inventory_production") {
    return detectedModules.some(
      (m) =>
        m === "Inventory" || m === "Produksi" || m === "Inventory / Produksi"
    );
  }
  if (filter === "finance") {
    return detectedModules.includes("Finance");
  }
  return true;
}

function TableTagList({ tables }: { tables: string[] }) {
  if (tables.length === 0) return null;
  const visible = tables.slice(0, MAX_TABLE_TAGS);
  const remaining = tables.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
      {visible.map((tbl) => (
        <span
          key={tbl}
          className="rounded border border-zinc-200 px-1.5 py-0.5 dark:border-white/[0.08]"
        >
          {tbl}
        </span>
      ))}
      {remaining > 0 && (
        <span className="tabular-nums text-zinc-400 dark:text-zinc-500">
          +{remaining} lainnya
        </span>
      )}
    </div>
  );
}

function InCodeMatchBadge() {
  return (
    <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:text-amber-300">
      Cocok di dalam kode
    </span>
  );
}

function getCorePriority(name: string): number {
  const upper = name.toUpperCase();
  if (upper === "SBO_SP_TRANSACTIONNOTIFICATION") return 0;
  if (upper === "SBO_SP_POSTTRANSACTIONNOTICE") return 1;
  if (upper.startsWith("SBO_SP_")) return 2;
  return 3;
}

export default function RulesPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { connected, checking, connectionVersion, openConnectModal } =
    useSapConnection();

  const [activeTab, setActiveTab] = useState<RulesTab>("sp");
  const [sortBy, setSortBy] = useState<SortOption>("core_first");
  const [moduleFilter, setModuleFilter] = useState<ModuleFilterOption>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [data, setData] = useState<SapRulesExploreResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notConnected, setNotConnected] = useState(false);
  const [selectedRule, setSelectedRule] = useState<SelectedRuleItem | null>(
    null
  );

  // Animasi GSAP hanya saat panel pertama dimuat atau saat berpindah tab (bukan saat scroll)
  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel || prefersReducedMotion()) return;
      gsap.fromTo(
        panel,
        { opacity: 0, y: 4 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION_DURATION.fast,
          ease: MOTION_EASE.enter,
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: containerRef, dependencies: [activeTab] }
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (isTyping) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchRules = useCallback(async (q: string, signal?: AbortSignal) => {
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      const res = await fetch(`/api/rules?${params.toString()}`, {
        cache: "no-store",
        signal,
      });
      const payload = (await res.json()) as SapRulesExploreResponse & {
        code?: string;
        error?: string;
      };
      if (res.status === 401 || payload.code === "NOT_CONNECTED") {
        return {
          ok: false as const,
          aborted: false as const,
          notConnected: true as const,
        };
      }
      if (!res.ok) {
        return {
          ok: false as const,
          aborted: false as const,
          notConnected: false as const,
          error: payload.error ?? "Gagal memuat Aturan Sistem SAP.",
        };
      }
      return { ok: true as const, payload };
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return {
          ok: false as const,
          aborted: true as const,
          notConnected: false as const,
        };
      }
      return {
        ok: false as const,
        aborted: false as const,
        notConnected: false as const,
        error: "Gagal menghubungi server aplikasi.",
      };
    }
  }, []);

  useEffect(() => {
    if (checking) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (!connected) {
        setData(null);
        setSelectedRule(null);
        setErrorMsg(null);
        setNotConnected(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      setNotConnected(false);
      setSelectedRule(null);

      void fetchRules(debouncedQuery, controller.signal).then((res) => {
        if (controller.signal.aborted) return;
        if (res.ok) {
          setData(res.payload);
        } else if (!res.aborted) {
          if (res.notConnected) {
            setData(null);
            setNotConnected(true);
          } else {
            setErrorMsg(res.error ?? "Gagal memuat Aturan Sistem SAP.");
          }
        }
        setLoading(false);
      });
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [checking, connected, connectionVersion, debouncedQuery, fetchRules]);

  const sortedProcedures = useMemo(() => {
    const list = (data?.procedures ?? []).filter((p) =>
      matchesModuleFilter(p.detectedModules, moduleFilter)
    );
    list.sort((a, b) => {
      if (sortBy === "core_first") {
        const pa = getCorePriority(a.name);
        const pb = getCorePriority(b.name);
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "name_asc") return a.name.localeCompare(b.name);
      if (sortBy === "name_desc") return b.name.localeCompare(a.name);
      return (
        new Date(b.modifyDate).getTime() - new Date(a.modifyDate).getTime() ||
        a.name.localeCompare(b.name)
      );
    });
    return list;
  }, [data?.procedures, moduleFilter, sortBy]);

  const { coreProcedures, customProcedures } = useMemo(() => {
    return {
      coreProcedures: sortedProcedures.filter((p) => p.category === "core"),
      customProcedures: sortedProcedures.filter((p) => p.category === "custom"),
    };
  }, [sortedProcedures]);

  const sortedViews = useMemo(() => {
    const list = (data?.views ?? []).filter((v) =>
      matchesModuleFilter(v.detectedModules, moduleFilter)
    );
    list.sort((a, b) => {
      if (sortBy === "name_desc") return b.name.localeCompare(a.name);
      if (sortBy === "modified_desc") {
        return (
          new Date(b.modifyDate).getTime() - new Date(a.modifyDate).getTime() ||
          a.name.localeCompare(b.name)
        );
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [data?.views, moduleFilter, sortBy]);

  const sortedFms = useMemo(() => {
    const list = (data?.formattedSearches ?? []).filter((f) =>
      matchesModuleFilter(f.detectedModules, moduleFilter)
    );
    list.sort((a, b) => {
      if (sortBy === "name_desc") return b.queryName.localeCompare(a.queryName);
      if (sortBy === "name_asc") return a.queryName.localeCompare(b.queryName);
      return (
        a.formId.localeCompare(b.formId) ||
        a.queryName.localeCompare(b.queryName)
      );
    });
    return list;
  }, [data?.formattedSearches, moduleFilter, sortBy]);

  const handleTabChange = useCallback((nextTab: RulesTab) => {
    setActiveTab(nextTab);
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, []);

  const handleNoteSaved = useCallback(
    (objectName: string, note: string | null) => {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          procedures: prev.procedures.map((p) =>
            p.fullName === objectName ? { ...p, manualNote: note } : p
          ),
        };
      });
      setSelectedRule((prev) => {
        if (prev?.kind === "sp" && prev.item.fullName === objectName) {
          return {
            kind: "sp",
            item: { ...prev.item, manualNote: note },
          };
        }
        return prev;
      });
    },
    []
  );

  const renderProcedureRow = (sp: StoredProcedureRule) => (
    <button
      key={sp.objectId}
      type="button"
      onClick={() => setSelectedRule({ kind: "sp", item: sp })}
      className="flex w-full flex-col gap-2 px-5 py-3 text-left transition-colors hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {sp.category === "core" && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          )}
          <span className="font-mono text-sm font-medium text-zinc-950 dark:text-zinc-50">
            {sp.name}
          </span>
          <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
            {sp.schemaName}
          </span>
          {sp.category === "core" && (
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
              Core SAP
            </span>
          )}
          {sp.matchedInCode && <InCodeMatchBadge />}
        </div>

        {(sp.coreRole || sp.manualNote) && (
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {sp.manualNote ? `Catatan: ${sp.manualNote}` : sp.coreRole}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-4 lg:justify-end">
        <TableTagList tables={sp.detectedTables} />
        <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
          {new Date(sp.modifyDate).toLocaleDateString("id-ID")}
        </span>
      </div>
    </button>
  );

  return (
    <div
      ref={containerRef}
      className="flex h-[calc(100vh-3rem)] w-full flex-col overflow-hidden bg-[var(--bg-app)]"
    >
      {/* BAGIAN ATAS TETAP DIAM (Full-Width, Solid 100% Sama dengan Canvas Utama, Tanpa Blur) */}
      <header className="shrink-0 border-b border-zinc-200 bg-[var(--bg-app)] px-6 pt-5 pb-3.5 dark:border-white/[0.06] md:px-8">
        <div className="mx-auto max-w-7xl space-y-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Aturan Sistem
              </h1>
              <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                sys.sql_modules · CSHS · OUQR
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Explorer Stored Procedure, SQL View &amp; Formatted Search (100% Read-Only)
            </p>
          </div>

          {/* Baris Pencarian + Filter Modul + Sort */}
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex h-8 flex-1 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 dark:border-white/[0.08] dark:bg-zinc-900/70">
            <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Cari SP, View, FMS, atau isi kode SQL"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama, tabel (OPOR), teks error, atau kolom (U_)..."
              className="h-full w-full bg-transparent text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-zinc-400" />
            ) : searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Hapus pencarian"
                className="rounded p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="hidden font-mono text-[10px] text-zinc-400 dark:text-zinc-600 sm:inline">
                /
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 dark:border-white/[0.08] dark:bg-zinc-900/70">
              <Filter className="h-3 w-3 shrink-0 text-zinc-400 dark:text-zinc-500" />
              <label htmlFor="rules-module-filter" className="sr-only">
                Filter Modul SAP
              </label>
              <select
                id="rules-module-filter"
                value={moduleFilter}
                onChange={(e) =>
                  setModuleFilter(e.target.value as ModuleFilterOption)
                }
                className="h-full bg-transparent text-xs font-medium text-zinc-800 focus:outline-none dark:text-zinc-200"
              >
                <option
                  value="all"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Semua Modul
                </option>
                <option
                  value="purchasing"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Pembelian (PR/PO/GRPO/AP)
                </option>
                <option
                  value="sales"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Penjualan (SO/DO/AR)
                </option>
                <option
                  value="inventory_production"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Inventory &amp; Produksi
                </option>
                <option
                  value="finance"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Finance
                </option>
              </select>
            </div>

            <div className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 dark:border-white/[0.08] dark:bg-zinc-900/70">
              <ArrowUpDown className="h-3 w-3 shrink-0 text-zinc-400 dark:text-zinc-500" />
              <label htmlFor="rules-sort-select" className="sr-only">
                Urutkan daftar
              </label>
              <select
                id="rules-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-full bg-transparent text-xs font-medium text-zinc-800 focus:outline-none dark:text-zinc-200"
              >
                <option
                  value="core_first"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Urutkan: Core SAP Dulu
                </option>
                <option
                  value="name_asc"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Urutkan: Nama (A - Z)
                </option>
                <option
                  value="name_desc"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Urutkan: Nama (Z - A)
                </option>
                <option
                  value="modified_desc"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Urutkan: Terakhir Diubah
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* 3 Tab */}
        <div
          role="tablist"
          aria-label="Kategori Aturan Sistem"
          className="inline-flex flex-wrap gap-1 rounded-md border border-zinc-200 bg-white p-0.5 dark:border-white/[0.06] dark:bg-zinc-900/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "sp"}
            onClick={() => handleTabChange("sp")}
            className={cn(
              "rounded px-3 py-1 text-xs font-medium tabular-nums transition-colors",
              activeTab === "sp"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            Stored Procedures ({sortedProcedures.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "views"}
            onClick={() => handleTabChange("views")}
            className={cn(
              "rounded px-3 py-1 text-xs font-medium tabular-nums transition-colors",
              activeTab === "views"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            Views ({sortedViews.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "fms"}
            onClick={() => handleTabChange("fms")}
            className={cn(
              "rounded px-3 py-1 text-xs font-medium tabular-nums transition-colors",
              activeTab === "fms"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            Formatted Search (FMS) ({sortedFms.length})
          </button>
        </div>
        </div>
      </header>

      {/* BAGIAN BAWAH: HANYA AREA DAFTAR LIST YANG DI-SCROLL */}
      <div
        ref={scrollAreaRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4 md:px-8"
      >
        <div className="mx-auto max-w-7xl">
        {/* Belum Terhubung */}
        {notConnected && !loading && (
          <SapNotConnectedState onConnectClick={openConnectModal} />
        )}

        {/* Peringatan Permission / Error */}
        {errorMsg && !notConnected && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs text-rose-600 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-rose-400"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {data && data.warnings.length > 0 && (
          <div className="mb-4 space-y-1 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs text-amber-600 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-amber-400">
            {data.warnings.map((w, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Konten Tab Aktif */}
        {data && (
          <div ref={panelRef} className="space-y-5 pb-4">
            {/* TAB 1: STORED PROCEDURES */}
            {activeTab === "sp" && (
              <>
                {sortedProcedures.length === 0 ? (
                  <div className="rounded-lg border border-zinc-200 bg-white px-5 py-10 text-center text-xs text-zinc-400 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-zinc-500">
                    Tidak ada Stored Procedure yang cocok dengan filter dan
                    pencarian.
                  </div>
                ) : sortBy === "core_first" ? (
                  <div className="space-y-5">
                    {coreProcedures.length > 0 && (
                      <section className="space-y-2">
                        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          SP Bawaan SAP (Core) · {coreProcedures.length}
                        </h2>
                        <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
                          {coreProcedures.map(renderProcedureRow)}
                        </div>
                      </section>
                    )}

                    {customProcedures.length > 0 && (
                      <section className="space-y-2">
                        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                          SP Custom Perusahaan · {customProcedures.length}
                        </h2>
                        <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
                          {customProcedures.map(renderProcedureRow)}
                        </div>
                      </section>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
                    {sortedProcedures.map(renderProcedureRow)}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: VIEWS */}
            {activeTab === "views" && (
              <>
                {sortedViews.length === 0 ? (
                  <div className="rounded-lg border border-zinc-200 bg-white px-5 py-10 text-center text-xs text-zinc-400 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-zinc-500">
                    Tidak ada SQL View yang cocok dengan filter dan pencarian.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
                    {sortedViews.map((view) => (
                      <button
                        key={view.objectId}
                        type="button"
                        onClick={() =>
                          setSelectedRule({ kind: "view", item: view })
                        }
                        className="flex w-full flex-col gap-2 px-5 py-3 text-left transition-colors hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-medium text-zinc-950 dark:text-zinc-50">
                              {view.name}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                              {view.schemaName}
                            </span>
                            {view.matchedInCode && <InCodeMatchBadge />}
                          </div>
                          {view.detectedModules.length > 0 && (
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              Modul: {view.detectedModules.join(", ")}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-4 lg:justify-end">
                          <TableTagList tables={view.detectedTables} />
                          <span className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                            {new Date(view.modifyDate).toLocaleDateString(
                              "id-ID"
                            )}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* TAB 3: FORMATTED SEARCH (FMS) */}
            {activeTab === "fms" && (
              <>
                {sortedFms.length === 0 ? (
                  <div className="rounded-lg border border-zinc-200 bg-white px-5 py-10 text-center text-xs text-zinc-400 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-zinc-500">
                    Tidak ada Formatted Search yang cocok dengan filter dan
                    pencarian.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
                    {sortedFms.map((fms) => (
                      <div
                        key={`${fms.indexId}-${fms.formId}-${fms.itemId}`}
                        className="flex flex-col gap-2.5 px-5 py-3 transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.03] lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-medium text-zinc-950 dark:text-zinc-50">
                              {fms.queryName}
                            </span>
                            {fms.categoryName && (
                              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                                {fms.categoryName}
                              </span>
                            )}
                            {fms.matchedInCode && <InCodeMatchBadge />}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-mono tabular-nums">
                              Form {fms.formId} ({fms.formLabel})
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span className="font-mono tabular-nums">
                              Item {fms.itemId}
                              {fms.colId ? ` / Col ${fms.colId}` : ""}
                            </span>
                            <span className="text-zinc-300 dark:text-zinc-700">
                              ·
                            </span>
                            <span>{fms.refreshMode}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-3 lg:justify-end">
                          <TableTagList tables={fms.detectedTables} />
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRule({ kind: "fms", item: fms })
                            }
                            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white/[0.16] dark:hover:bg-white/[0.06]"
                          >
                            <Eye className="h-3 w-3" />
                            Preview SQL
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Drawer Detail & Syntax Highlighted SQL */}
      <RuleDetailDrawer
        key={
          selectedRule
            ? selectedRule.kind === "fms"
              ? `fms-${selectedRule.item.indexId}`
              : `${selectedRule.kind}-${selectedRule.item.objectId}`
            : "closed"
        }
        selected={selectedRule}
        searchQuery={debouncedQuery}
        onNoteSaved={handleNoteSaved}
        onClose={() => setSelectedRule(null)}
      />
    </div>
  );
}
