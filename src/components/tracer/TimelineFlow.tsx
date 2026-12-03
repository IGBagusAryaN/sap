"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { useStaggerList } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  P2PDocumentType,
  P2PLinkEdge,
  P2PStageBucket,
  SapDocumentStatus,
  TracedDocumentNode,
} from "@/types/sap-tracer";

interface TimelineFlowProps {
  stages: P2PStageBucket[];
  edges: P2PLinkEdge[];
  selectedDocKey: string | null;
  traceVersion: number;
  onSelectDocument: (doc: TracedDocumentNode) => void;
}

type LineageRole = "focus" | "ancestor" | "descendant";

const STATUS_DOT_MAP: Record<
  SapDocumentStatus,
  { dot: string; text: string; tooltip: string }
> = {
  open: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    tooltip: "Dokumen masih menunggu proses lanjutan",
  },
  closed: {
    dot: "bg-zinc-400 dark:bg-zinc-500",
    text: "text-zinc-500 dark:text-zinc-400",
    tooltip: "Dokumen sudah selesai diproses ke tahap berikutnya",
  },
  canceled: {
    dot: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
    tooltip: "Dokumen telah dibatalkan",
  },
};

const SHORT_STAGE_NAME: Record<P2PDocumentType, string> = {
  PR: "PR",
  PO: "PO",
  GRPO: "GRPO",
  AP_INVOICE: "A/P Invoice",
};

function formatDateId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAmount(amount: number, currency: string): string {
  const formatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${currency || "IDR"} ${formatted}`;
}

export function TimelineFlow({
  stages,
  edges,
  selectedDocKey,
  traceVersion,
  onSelectDocument,
}: TimelineFlowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  useStaggerList(containerRef, '[data-gsap="stagger-item"]', [traceVersion]);

  const activeFocusKey = hoveredKey ?? selectedDocKey;

  const docByKey = useMemo(() => {
    const map = new Map<string, TracedDocumentNode>();
    for (const stage of stages) {
      for (const doc of stage.documents) {
        map.set(doc.key, doc);
      }
    }
    return map;
  }, [stages]);

  // Penelusuran silsilah terarah: hanya induk ke atas & turunan ke bawah.
  const lineageMap = useMemo(() => {
    const roles = new Map<string, LineageRole>();
    if (!activeFocusKey) return roles;

    roles.set(activeFocusKey, "focus");

    const ancestorQueue: string[] = [activeFocusKey];
    while (ancestorQueue.length > 0) {
      const current = ancestorQueue.shift()!;
      for (const edge of edges) {
        if (edge.toKey === current && !roles.has(edge.fromKey)) {
          roles.set(edge.fromKey, "ancestor");
          ancestorQueue.push(edge.fromKey);
        }
      }
    }

    const descendantQueue: string[] = [activeFocusKey];
    while (descendantQueue.length > 0) {
      const current = descendantQueue.shift()!;
      for (const edge of edges) {
        if (edge.fromKey === current && !roles.has(edge.toKey)) {
          roles.set(edge.toKey, "descendant");
          descendantQueue.push(edge.toKey);
        }
      }
    }

    return roles;
  }, [activeFocusKey, edges]);

  const relationSegments = useMemo(() => {
    if (!activeFocusKey) return null;
    const focusedDoc = docByKey.get(activeFocusKey);
    if (!focusedDoc) return null;

    const segments: Array<{
      key: string;
      text: string;
      isFocus: boolean;
    }> = [];

    for (const stage of stages) {
      const matchedInStage = stage.documents.filter((d) =>
        lineageMap.has(d.key)
      );
      if (matchedInStage.length === 0) continue;

      const isFocusStage = matchedInStage.some((d) => d.key === activeFocusKey);
      const stagePrefix = SHORT_STAGE_NAME[stage.docType];
      const docNums = matchedInStage.map((d) => `#${d.docNum}`).join(", ");

      segments.push({
        key: stage.docType,
        text: `${stagePrefix} ${docNums}`,
        isFocus: isFocusStage,
      });
    }

    return segments;
  }, [activeFocusKey, docByKey, lineageMap, stages]);

  return (
    <div ref={containerRef} className="space-y-3">
      {/* Bar Info Relasi Statis dengan Tinggi Tetap (Zero Layout Shift) */}
      <div className="flex h-9 items-center overflow-hidden rounded-lg border border-zinc-200 bg-white px-4 text-xs dark:border-white/[0.06] dark:bg-zinc-900/50">
        {relationSegments ? (
          <div className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[11.5px] tabular-nums">
            {relationSegments.map((seg, idx) => (
              <Fragment key={seg.key}>
                <span
                  className={cn(
                    "shrink-0",
                    seg.isFocus
                      ? "font-semibold text-zinc-950 dark:text-zinc-50"
                      : "text-zinc-500 dark:text-zinc-400"
                  )}
                >
                  {seg.text}
                </span>
                {idx < relationSegments.length - 1 && (
                  <span className="shrink-0 px-0.5 text-zinc-400 dark:text-zinc-500">
                    ➔
                  </span>
                )}
              </Fragment>
            ))}
          </div>
        ) : (
          <span className="truncate text-[11px] text-zinc-400 dark:text-zinc-500">
            Arahkan kursor ke kartu untuk melihat rantai relasi · Klik kartu
            untuk detail item
          </span>
        )}
      </div>

      {/* Grid 4 Kolom Timeline */}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[980px] grid-cols-4 divide-x divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-zinc-900/50">
          {stages.map((stage, stageIdx) => {
            const hasDocs = stage.documents.length > 0;

            return (
              <div key={stage.docType} className="flex flex-col">
                {/* Header Kolom Tahap */}
                <div className="flex items-baseline justify-between border-b border-zinc-200 px-4 py-3 dark:border-white/[0.06]">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
                      {stageIdx + 1}. {stage.label}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                      {stage.tableName} · {stage.documents.length}
                    </div>
                  </div>
                </div>

                {/* Daftar Kartu Dokumen */}
                <div className="flex-1 space-y-2.5 p-3.5">
                  {!hasDocs ? (
                    <div
                      data-gsap="stagger-item"
                      className="py-8 text-center text-xs text-zinc-400 dark:text-zinc-600"
                    >
                      Tidak ada dokumen
                    </div>
                  ) : (
                    stage.documents.map((doc) => {
                      const statusStyle = STATUS_DOT_MAP[doc.status];
                      const isConnected =
                        activeFocusKey !== null && lineageMap.has(doc.key);
                      const isDimmed =
                        activeFocusKey !== null && !lineageMap.has(doc.key);

                      return (
                        <button
                          key={doc.key}
                          type="button"
                          data-gsap="stagger-item"
                          onClick={() => onSelectDocument(doc)}
                          onMouseEnter={() => setHoveredKey(doc.key)}
                          onMouseLeave={() => setHoveredKey(null)}
                          className={cn(
                            "w-full rounded-md border p-3.5 text-left transition-[opacity,border-color,background-color] duration-200 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400",
                            isConnected
                              ? "opacity-100 border-zinc-500 bg-zinc-50/70 dark:border-zinc-500 dark:bg-white/[0.04]"
                              : isDimmed
                                ? "opacity-30 border-zinc-200 bg-transparent dark:border-white/[0.06]"
                                : "opacity-100 border-zinc-200 bg-transparent hover:border-zinc-400 hover:bg-zinc-50/60 dark:border-white/[0.06] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.03]"
                          )}
                        >
                          {/* Baris 1: Nomor Dokumen + Status Dot */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-sm font-semibold tabular-nums tracking-tight text-zinc-950 dark:text-zinc-50">
                                #{doc.docNum}
                              </span>
                              {doc.isSeedMatch && (
                                <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                                  Target
                                </span>
                              )}
                            </div>

                            <span
                              title={statusStyle.tooltip}
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1.5 text-[11px]",
                                statusStyle.text
                              )}
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  statusStyle.dot
                                )}
                              />
                              {doc.statusLabel}
                            </span>
                          </div>

                          {/* Baris 2: Vendor & Metadata Sekunder Ringkas */}
                          <div className="mt-2 space-y-0.5">
                            {doc.cardName && (
                              <div className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                                {doc.cardName}
                              </div>
                            )}
                            <div className="truncate text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                              {formatDateId(doc.docDate)}
                              {(doc.ownerName || doc.creatorName) &&
                                ` · ${doc.ownerName || doc.creatorName}`}
                            </div>
                            {doc.project && (
                              <div className="truncate font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                                {doc.project}
                              </div>
                            )}
                          </div>

                          {/* Baris 3: Nominal Sejajar + Jumlah Baris */}
                          <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-zinc-200/70 pt-2.5 dark:border-white/[0.05]">
                            <span className="font-mono text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100">
                              {formatAmount(doc.docTotal, doc.docCur)}
                            </span>
                            <span className="font-mono text-[10px] tabular-nums text-zinc-400 dark:text-zinc-500">
                              {doc.lines.length} item
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
