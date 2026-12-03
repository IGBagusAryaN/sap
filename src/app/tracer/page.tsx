"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useSapConnection } from "@/components/layout/SapConnectionProvider";
import { LineItemsDrawer } from "@/components/tracer/LineItemsDrawer";
import { MilestoneProgress } from "@/components/tracer/MilestoneProgress";
import { TimelineFlow } from "@/components/tracer/TimelineFlow";
import { TracerSearchBar } from "@/components/tracer/TracerSearchBar";
import { SapNotConnectedState } from "@/components/ui/SapNotConnectedState";
import { usePageEntrance } from "@/lib/gsap/hooks";
import type {
  P2PDocumentType,
  P2PTraceResult,
  TracedDocumentNode,
  TracerSearchMode,
} from "@/types/sap-tracer";

export default function TracerPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { connected, checking, connectionVersion, openConnectModal } =
    useSapConnection();

  const [mode, setMode] = useState<TracerSearchMode>("docNum");
  const [docType, setDocType] = useState<P2PDocumentType>("PO");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<P2PTraceResult | null>(null);
  const [traceVersion, setTraceVersion] = useState(0);
  const [selectedDoc, setSelectedDoc] = useState<TracedDocumentNode | null>(null);

  usePageEntrance(containerRef);

  // Reset hasil pelacakan saat user berganti database atau memutuskan koneksi
  useEffect(() => {
    const timer = setTimeout(() => {
      setResult(null);
      setSelectedDoc(null);
      setErrorMsg(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [connectionVersion]);

  const handleSearch = useCallback(async () => {
    if (!connected) {
      openConnectModal();
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setErrorMsg(
        mode === "docNum"
          ? "Silakan masukkan Nomor Dokumen (DocNum) terlebih dahulu."
          : "Silakan masukkan Kode Proyek terlebih dahulu."
      );
      return;
    }

    if (mode === "docNum" && !/^\d+$/.test(trimmed)) {
      setErrorMsg(
        "Nomor Dokumen (DocNum) harus berupa angka bulat positif, misalnya 2400125."
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSelectedDoc(null);

    try {
      const params = new URLSearchParams({
        mode,
        docType,
        query: trimmed,
      });
      const res = await fetch(`/api/tracer?${params.toString()}`, {
        cache: "no-store",
      });

      const payload = (await res.json()) as P2PTraceResult & {
        code?: string;
        error?: string;
      };

      if (res.status === 401 || payload.code === "NOT_CONNECTED") {
        setResult(null);
        openConnectModal();
        return;
      }

      if (!res.ok) {
        setResult(null);
        setErrorMsg(
          payload.error ?? "Terjadi kesalahan saat melacak dokumen SAP."
        );
        return;
      }

      setResult(payload);
      setTraceVersion((v) => v + 1);
    } catch {
      setResult(null);
      setErrorMsg(
        "Gagal menghubungi server aplikasi. Periksa koneksi atau status server Next.js."
      );
    } finally {
      setLoading(false);
    }
  }, [connected, docType, mode, openConnectModal, query]);

  const handleReset = useCallback(() => {
    setQuery("");
    setErrorMsg(null);
    setResult(null);
    setSelectedDoc(null);
  }, []);

  return (
    <div ref={containerRef} className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Lacak Dokumen"
        description="Telusuri keterkaitan dokumen Procure-to-Pay dari PR, PO, GRPO hingga A/P Invoice secara Read-Only."
        badge="OPRQ · OPOR · OPDN · OPCH"
      />

      <TracerSearchBar
        mode={mode}
        docType={docType}
        query={query}
        loading={loading}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setErrorMsg(null);
        }}
        onDocTypeChange={(nextType) => {
          setDocType(nextType);
          setErrorMsg(null);
        }}
        onQueryChange={setQuery}
        onSubmit={() => void handleSearch()}
        onReset={handleReset}
      />

      {/* Pesan Error Validasi / Koneksi */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs dark:border-white/[0.06] dark:bg-zinc-900/50"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
          <span className="text-rose-600 dark:text-rose-400">{errorMsg}</span>
        </div>
      )}

      {/* Hasil Kosong / Dokumen Tidak Ditemukan */}
      {result && !result.found && !errorMsg && (
        <div className="rounded-lg border border-zinc-200 bg-white px-6 py-14 text-center dark:border-white/[0.06] dark:bg-zinc-900/50">
          <div className="mx-auto mb-3 flex w-fit items-center gap-2 text-xs font-medium text-amber-600 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Dokumen Tidak Ditemukan
          </div>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {result.message}
          </p>
        </div>
      )}

      {/* Hasil Milestone & Timeline Horizontal */}
      {result && result.found && (
        <div className="space-y-4">
          <div className="px-1 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            {result.message}
          </div>

          <MilestoneProgress
            stages={result.stages}
            traceVersion={traceVersion}
          />

          <TimelineFlow
            stages={result.stages}
            edges={result.edges}
            selectedDocKey={selectedDoc?.key ?? null}
            traceVersion={traceVersion}
            onSelectDocument={(doc) => setSelectedDoc(doc)}
          />
        </div>
      )}

      {!checking && !connected && (
        <SapNotConnectedState onConnectClick={openConnectModal} />
      )}

      {/* Panduan Ringkas Sebelum Pencarian */}
      {connected && !result && !errorMsg && !loading && (
        <div
          data-gsap="enter"
          className="rounded-lg border border-zinc-200 bg-white px-5 py-4 text-xs leading-relaxed text-zinc-500 dark:border-white/[0.06] dark:bg-zinc-900/50 dark:text-zinc-400"
        >
          Masukkan <span className="font-medium text-zinc-900 dark:text-zinc-200">Nomor Dokumen</span> atau{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-200">Kode Proyek</span> pada kolom di atas, lalu pilih jenis dokumen awal untuk menelusuri relasi{" "}
          <code className="font-mono text-zinc-700 dark:text-zinc-300">BaseEntry</code> /{" "}
          <code className="font-mono text-zinc-700 dark:text-zinc-300">BaseType</code> dua arah secara otomatis.
        </div>
      )}

      {/* Slide-Over Drawer Detail Item */}
      <LineItemsDrawer
        document={selectedDoc}
        stages={result?.stages ?? []}
        edges={result?.edges ?? []}
        onSelectDocument={(doc) => setSelectedDoc(doc)}
        onClose={() => setSelectedDoc(null)}
      />
    </div>
  );
}
