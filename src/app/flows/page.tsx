"use client";

import { useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FlowDiagram } from "@/components/flows/FlowDiagram";
import { FlowNodeDrawer } from "@/components/flows/FlowNodeDrawer";
import {
  SAP_FLOW_CYCLES,
  type FlowCycleId,
  type SapFlowNode,
} from "@/data/sap-flows";
import { usePageEntrance } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";

export default function FlowsPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeCycleId, setActiveCycleId] = useState<FlowCycleId>("p2p");
  const [selectedNode, setSelectedNode] = useState<SapFlowNode | null>(null);

  usePageEntrance(containerRef);

  const activeCycle = useMemo(
    () =>
      SAP_FLOW_CYCLES.find((c) => c.id === activeCycleId) ?? SAP_FLOW_CYCLES[0],
    [activeCycleId]
  );

  const handleSelectCycle = (cycleId: FlowCycleId) => {
    setActiveCycleId(cycleId);
    setSelectedNode(null);
  };

  return (
    <div ref={containerRef} className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Alur Bisnis SAP"
        description="Skema flowchart modul transaksi SAP Business One, tabel database, PIC divisi, serta dampak stok dan jurnal G/L."
        badge="P2P · O2C · Produksi"
      />

      {/* Tab Segmented Minimalis */}
      <div
        data-gsap="enter"
        role="tablist"
        aria-label="Siklus Bisnis SAP B1"
        className="inline-flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 dark:border-white/[0.06] dark:bg-zinc-900/50"
      >
        {SAP_FLOW_CYCLES.map((cycle) => {
          const isActive = cycle.id === activeCycleId;

          return (
            <button
              key={cycle.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectCycle(cycle.id)}
              className={cn(
                "rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400",
                isActive
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              )}
            >
              {cycle.title}
            </button>
          );
        })}
      </div>

      {/* Flowchart Interaktif */}
      <FlowDiagram
        cycle={activeCycle}
        selectedNodeId={selectedNode?.id ?? null}
        onSelectNode={(node) => setSelectedNode(node)}
      />

      {/* Tabel Referensi Ringkas */}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-white/[0.06] dark:bg-zinc-900/50">
        <div className="border-b border-zinc-200 px-5 py-3 text-xs font-medium tracking-tight text-zinc-900 dark:border-white/[0.06] dark:text-zinc-100">
          Referensi Tabel &amp; Posting — {activeCycle.title}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-zinc-200 text-[11px] font-medium text-zinc-400 dark:border-white/[0.06] dark:text-zinc-500">
              <tr>
                <th className="px-5 py-2.5">#</th>
                <th className="px-5 py-2.5">Dokumen</th>
                <th className="px-5 py-2.5">Tabel</th>
                <th className="px-5 py-2.5">ObjType</th>
                <th className="px-5 py-2.5">Divisi / PIC</th>
                <th className="px-5 py-2.5">Stok</th>
                <th className="px-5 py-2.5">Jurnal G/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
              {activeCycle.nodes.map((node) => (
                <tr
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className="cursor-pointer transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-5 py-2.5 font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                    {node.step}
                  </td>
                  <td className="px-5 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {node.name}
                  </td>
                  <td className="px-5 py-2.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                    {node.headerTable} / {node.detailTable}
                  </td>
                  <td className="px-5 py-2.5 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {node.objType}
                  </td>
                  <td className="px-5 py-2.5 text-zinc-500 dark:text-zinc-400">
                    {node.divisionPic}
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          node.affectsStock
                            ? "bg-emerald-500"
                            : "bg-zinc-300 dark:bg-zinc-700"
                        )}
                      />
                      {node.affectsStock ? "Ya" : "Tidak"}
                    </span>
                  </td>
                  <td className="px-5 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          node.affectsGl
                            ? "bg-sky-500"
                            : "bg-zinc-300 dark:bg-zinc-700"
                        )}
                      />
                      {node.affectsGl ? "Ya" : "Tidak"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer Detail Node */}
      <FlowNodeDrawer
        node={selectedNode}
        cycleTitle={activeCycle.title}
        onClose={() => setSelectedNode(null)}
      />
    </div>
  );
}
