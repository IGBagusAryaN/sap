"use client";

import { Fragment, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { useStaggerList } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  SapFlowCycle,
  SapFlowNode,
  SystemImpactCategory,
} from "@/data/sap-flows";

interface FlowDiagramProps {
  cycle: SapFlowCycle;
  selectedNodeId: string | null;
  onSelectNode: (node: SapFlowNode) => void;
}

const IMPACT_DOT_MAP: Record<
  SystemImpactCategory,
  { dot: string; text: string }
> = {
  none: {
    dot: "bg-zinc-400 dark:bg-zinc-500",
    text: "text-zinc-500 dark:text-zinc-400",
  },
  commitment: {
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
  },
  stock_and_gl: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  gl_only: {
    dot: "bg-sky-500",
    text: "text-sky-600 dark:text-sky-400",
  },
  stock_optional_gl: {
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
  },
};

export function FlowDiagram({
  cycle,
  selectedNodeId,
  onSelectNode,
}: FlowDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useStaggerList(containerRef, '[data-gsap="flow-node"]', [cycle.id]);

  return (
    <div
      ref={containerRef}
      className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-white/[0.06] dark:bg-zinc-900/50"
    >
      {/* Header Siklus */}
      <div className="mb-5 flex flex-col gap-1.5 border-b border-zinc-200 pb-4 dark:border-white/[0.06] sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
            {cycle.title}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {cycle.description}
          </p>
        </div>

        <span className="shrink-0 text-[11px] text-zinc-400 dark:text-zinc-500">
          Klik modul untuk detail tabel &amp; dampak
        </span>
      </div>

      {/* Flowchart Horizontal */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[960px] items-stretch gap-2">
          {cycle.nodes.map((node, index) => {
            const isSelected = selectedNodeId === node.id;
            const impactMeta = IMPACT_DOT_MAP[node.impactCategory];

            return (
              <Fragment key={node.id}>
                <button
                  type="button"
                  data-gsap="flow-node"
                  onClick={() => onSelectNode(node)}
                  className={cn(
                    "group flex flex-1 flex-col justify-between rounded-md border p-4 text-left transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400",
                    isSelected
                      ? "border-zinc-900 bg-zinc-50 dark:border-zinc-300 dark:bg-white/[0.06]"
                      : "border-zinc-200 bg-transparent hover:border-zinc-300 hover:bg-zinc-50/70 dark:border-white/[0.06] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.03]"
                  )}
                >
                  <div>
                    {/* Step & ObjType */}
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                      <span>0{node.step}</span>
                      <span>Obj {node.objType}</span>
                    </div>

                    {/* Nama Dokumen */}
                    <h3 className="mt-2.5 text-[13px] font-semibold leading-snug tracking-tight text-zinc-950 dark:text-zinc-100">
                      {node.name}
                    </h3>

                    {/* Tabel Header / Detail */}
                    <div className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      {node.headerTable} / {node.detailTable}
                    </div>

                    {/* Divisi / PIC */}
                    <div className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {node.divisionPic}
                    </div>
                  </div>

                  {/* Status Dampak Sistem dengan Dot 6px */}
                  <div className="mt-4 border-t border-zinc-200/80 pt-3 dark:border-white/[0.05]">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[11px]",
                        impactMeta.text
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          impactMeta.dot
                        )}
                      />
                      <span className="truncate">{node.impactLabel}</span>
                    </span>
                  </div>
                </button>

                {/* Penghubung Minimalis */}
                {index < cycle.nodes.length - 1 && (
                  <div
                    data-gsap="flow-node"
                    className="flex w-12 shrink-0 flex-col items-center justify-center gap-1 text-center"
                  >
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-300 dark:text-zinc-600" />
                    {node.connectorLabel && (
                      <span className="text-[10px] leading-tight text-zinc-400 dark:text-zinc-500">
                        {node.connectorLabel}
                      </span>
                    )}
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Legenda Minimalis */}
      <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-zinc-200 pt-3.5 text-[11px] text-zinc-500 dark:border-white/[0.06] dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Stok Fisik &amp; Jurnal G/L
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          Khusus Jurnal G/L
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Komitmen Stok
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500" />
          Non-Posting
        </span>
      </div>
    </div>
  );
}
