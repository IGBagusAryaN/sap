"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useDrawerReveal } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type { SapFlowNode, SystemImpactCategory } from "@/data/sap-flows";

interface FlowNodeDrawerProps {
  node: SapFlowNode | null;
  cycleTitle: string;
  onClose: () => void;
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

export function FlowNodeDrawer({
  node,
  cycleTitle,
  onClose,
}: FlowNodeDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useDrawerReveal(panelRef, backdropRef, Boolean(node));

  useEffect(() => {
    if (!node) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [node, onClose]);

  if (!node) return null;

  const impactMeta = IMPACT_DOT_MAP[node.impactCategory];

  return (
    <div
      ref={backdropRef}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flow-node-title"
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#0D0D0F]"
      >
        {/* Header Drawer */}
        <div className="flex items-start justify-between border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
          <div>
            <div className="text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {cycleTitle} · Tahap {node.step}
            </div>
            <h2
              id="flow-node-title"
              className="mt-0.5 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              {node.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail modul"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Konten Detail dengan Divider Datar */}
        <div className="flex-1 divide-y divide-zinc-200 overflow-y-auto px-6 text-xs dark:divide-white/[0.06]">
          {/* Spesifikasi Tabel & ObjType */}
          <div className="grid grid-cols-3 gap-4 py-5">
            <div>
              <span className="block text-[11px] text-zinc-400 dark:text-zinc-500">
                Tabel Header
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                {node.headerTable}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 dark:text-zinc-500">
                Tabel Detail
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                {node.detailTable}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 dark:text-zinc-500">
                ObjType
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-100">
                {node.objType}
              </span>
            </div>
          </div>

          {/* Divisi / PIC */}
          <div className="py-5">
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Divisi / PIC Penginput
            </div>
            <div className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
              {node.divisionPic}
            </div>
          </div>

          {/* Dampak ke Sistem */}
          <div className="space-y-3 py-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Dampak ke Sistem SAP
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  impactMeta.text
                )}
              >
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", impactMeta.dot)}
                />
                {node.impactLabel}
              </span>
            </div>

            <div className="flex items-center gap-6 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    node.affectsStock
                      ? "bg-emerald-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  )}
                />
                <span className="text-zinc-500 dark:text-zinc-400">
                  Stok (Inventory):{" "}
                  <strong className="font-medium text-zinc-900 dark:text-zinc-100">
                    {node.affectsStock ? "Berpengaruh" : "Tidak"}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    node.affectsGl
                      ? "bg-sky-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  )}
                />
                <span className="text-zinc-500 dark:text-zinc-400">
                  Jurnal G/L:{" "}
                  <strong className="font-medium text-zinc-900 dark:text-zinc-100">
                    {node.affectsGl ? "Berpengaruh" : "Tidak"}
                  </strong>
                </span>
              </div>
            </div>

            <p className="leading-relaxed text-zinc-600 dark:text-zinc-300">
              {node.impactDescription}
            </p>
          </div>

          {/* Fungsi Bisnis */}
          <div className="space-y-1.5 py-5">
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Ringkasan Proses Bisnis
            </div>
            <p className="leading-relaxed text-zinc-600 dark:text-zinc-300">
              {node.businessSummary}
            </p>
          </div>

          {/* Catatan Teknis Admin SAP */}
          <div className="space-y-1.5 py-5">
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Catatan Teknis Administrator SAP
            </div>
            <p className="leading-relaxed text-zinc-600 dark:text-zinc-300">
              {node.adminNotes}
            </p>
          </div>
        </div>

        {/* Footer Drawer */}
        <div className="flex items-center justify-end border-t border-zinc-200 px-6 py-3 dark:border-white/[0.06]">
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
