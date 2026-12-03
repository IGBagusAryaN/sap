"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, X } from "lucide-react";
import { useDrawerReveal } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  P2PLinkEdge,
  P2PStageBucket,
  SapDocumentStatus,
  TracedDocumentNode,
} from "@/types/sap-tracer";

interface LineItemsDrawerProps {
  document: TracedDocumentNode | null;
  stages: P2PStageBucket[];
  edges: P2PLinkEdge[];
  onSelectDocument: (doc: TracedDocumentNode) => void;
  onClose: () => void;
}

const STATUS_STYLE_MAP: Record<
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

const OBJ_TYPE_LABELS: Record<number, string> = {
  1470000113: "PR",
  22: "PO",
  20: "GRPO",
  18: "A/P Invoice",
  19: "A/P Credit Memo",
  21: "Goods Return",
  46: "Outgoing Payment",
};

function formatDateId(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(value);
}

function CopyableMonoValue({
  value,
  copyText,
}: {
  value: string;
  copyText?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const textToCopy = copyText ?? value;
    if (!textToCopy || textToCopy === "—") return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Abaikan jika browser membatasi akses clipboard
    }
  }, [copyText, value]);

  const canCopy = Boolean(copyText ?? value) && value !== "—";

  return (
    <div className="mt-1 flex items-center gap-1.5">
      <span className="truncate font-mono text-xs font-medium tabular-nums text-zinc-950 dark:text-zinc-100">
        {value}
      </span>
      {canCopy && (
        <button
          type="button"
          onClick={() => void handleCopy()}
          title={`Salin "${copyText ?? value}"`}
          aria-label={`Salin ${copyText ?? value}`}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-zinc-200 text-zinc-400 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-500 dark:hover:border-white/[0.16] dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
        >
          {copied ? (
            <Check className="h-2.5 w-2.5 text-emerald-500" />
          ) : (
            <Copy className="h-2.5 w-2.5" />
          )}
        </button>
      )}
    </div>
  );
}

interface RelationLinkItem {
  key: string;
  objType: number;
  docEntry: number;
  label: string;
  doc: TracedDocumentNode | null;
}

export function LineItemsDrawer({
  document,
  stages,
  edges,
  onSelectDocument,
  onClose,
}: LineItemsDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [showTechnicalCols, setShowTechnicalCols] = useState(true);

  useDrawerReveal(panelRef, backdropRef, Boolean(document));

  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [document, onClose]);

  const docByKey = useMemo(() => {
    const map = new Map<string, TracedDocumentNode>();
    for (const stage of stages) {
      for (const doc of stage.documents) {
        map.set(doc.key, doc);
      }
    }
    return map;
  }, [stages]);

  const { baseRelations, targetRelations } = useMemo(() => {
    if (!document) {
      return {
        baseRelations: [] as RelationLinkItem[],
        targetRelations: [] as RelationLinkItem[],
      };
    }

    const baseMap = new Map<string, RelationLinkItem>();
    const targetMap = new Map<string, RelationLinkItem>();

    for (const line of document.lines) {
      if (line.baseType !== null && line.baseEntry !== null) {
        const key = `${line.baseType}:${line.baseEntry}`;
        if (!baseMap.has(key)) {
          const linked = docByKey.get(key) ?? null;
          const prefix =
            OBJ_TYPE_LABELS[line.baseType] ?? `Obj ${line.baseType}`;
          const numDisplay = linked
            ? `#${linked.docNum}`
            : line.baseRef
              ? `#${line.baseRef}`
              : "";
          baseMap.set(key, {
            key,
            objType: line.baseType,
            docEntry: line.baseEntry,
            label: `${prefix} ${numDisplay} (Entry: ${line.baseEntry})`.replace(
              /\s+/g,
              " "
            ),
            doc: linked,
          });
        }
      }

      if (line.targetType !== null && line.trgetEntry !== null) {
        const key = `${line.targetType}:${line.trgetEntry}`;
        if (!targetMap.has(key)) {
          const linked = docByKey.get(key) ?? null;
          const prefix =
            OBJ_TYPE_LABELS[line.targetType] ?? `Obj ${line.targetType}`;
          const numDisplay = linked ? `#${linked.docNum}` : "";
          targetMap.set(key, {
            key,
            objType: line.targetType,
            docEntry: line.trgetEntry,
            label: `${prefix} ${numDisplay} (Entry: ${line.trgetEntry})`.replace(
              /\s+/g,
              " "
            ),
            doc: linked,
          });
        }
      }
    }

    // Lengkapi Target Document dari edges (menangani kasus split ke banyak GRPO / Invoice)
    for (const edge of edges) {
      if (edge.fromKey !== document.key) continue;
      if (!targetMap.has(edge.toKey)) {
        const linked = docByKey.get(edge.toKey);
        if (linked) {
          const prefix =
            OBJ_TYPE_LABELS[linked.objType] ?? `Obj ${linked.objType}`;
          targetMap.set(edge.toKey, {
            key: edge.toKey,
            objType: linked.objType,
            docEntry: linked.docEntry,
            label: `${prefix} #${linked.docNum} (Entry: ${linked.docEntry})`,
            doc: linked,
          });
        }
      }
    }

    return {
      baseRelations: Array.from(baseMap.values()),
      targetRelations: Array.from(targetMap.values()),
    };
  }, [docByKey, document, edges]);

  if (!document) return null;

  const totalQty = document.lines.reduce((acc, line) => acc + line.quantity, 0);
  const totalOpenQty = document.lines.reduce(
    (acc, line) => acc + line.openQty,
    0
  );
  const statusStyle = STATUS_STYLE_MAP[document.status];
  const remainingInvoice =
    document.paidToDate !== null
      ? Math.max(0, document.docTotal - document.paidToDate)
      : null;

  const docStatusRawLabel =
    document.rawCanceled === "Y"
      ? `CANCELED=Y · DocStatus=${document.rawDocStatus}`
      : `DocStatus=${document.rawDocStatus} (${document.rawDocStatus === "C" ? "Closed" : "Open"}) · CANCELED=${document.rawCanceled}`;

  return (
    <div
      ref={backdropRef}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-doc-title"
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-5xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#0D0D0F]"
      >
        {/* Header Drawer */}
        <div className="flex items-start justify-between border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2
                id="drawer-doc-title"
                className="text-base font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50"
              >
                {document.stageLabel} #{document.docNum}
              </h2>
              <span
                title={statusStyle.tooltip}
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs",
                  statusStyle.text
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", statusStyle.dot)} />
                {document.statusLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
              Total Dokumen:{" "}
              <span className="font-mono font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
                {document.docCur} {formatNumber(document.docTotal)}
              </span>
              {document.project && (
                <>
                  {" "}
                  · Proyek:{" "}
                  <span className="font-mono text-zinc-700 dark:text-zinc-300">
                    {document.project}
                  </span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Konten Drawer */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 1. Bagian Header Metadata Teknis */}
          <section className="space-y-4 border-b border-zinc-200 pb-5 dark:border-white/[0.06]">
            {/* Identitas Utama SAP B1 */}
            <div>
              <div className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Identitas Teknis SAP B1
              </div>
              <div className="grid gap-3.5 rounded-lg border border-zinc-200 bg-zinc-50/50 p-4 dark:border-white/[0.06] dark:bg-white/[0.02] sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    DocNum
                  </div>
                  <CopyableMonoValue value={String(document.docNum)} />
                </div>

                <div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    DocEntry (PK)
                  </div>
                  <CopyableMonoValue value={String(document.docEntry)} />
                </div>

                <div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    ObjType · Tabel
                  </div>
                  <CopyableMonoValue
                    value={`${document.objType} · ${document.tableName}`}
                    copyText={String(document.objType)}
                  />
                </div>

                <div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    Series (NNM1)
                  </div>
                  <CopyableMonoValue
                    value={
                      document.seriesName
                        ? `${document.seriesName} (${document.series ?? "-"})`
                        : document.series !== null
                          ? String(document.series)
                          : "—"
                    }
                    copyText={
                      document.series !== null ? String(document.series) : undefined
                    }
                  />
                </div>

                <div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    DocStatus &amp; CANCELED
                  </div>
                  <div className="mt-1 font-mono text-[11.5px] text-zinc-800 dark:text-zinc-200">
                    {docStatusRawLabel}
                  </div>
                </div>
              </div>
            </div>

            {/* Informasi Spesifik Sesuai Modul */}
            <div>
              <div className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                Informasi Operasional Modul ({document.tableName})
              </div>

              {document.docType === "PR" && (
                <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Requester (ReqName)
                    </div>
                    <div className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                      {document.reqName || document.creatorName || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Required Date (ReqDate)
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateId(document.reqDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Departemen (Department)
                    </div>
                    <div className="mt-1 text-zinc-900 dark:text-zinc-100">
                      {document.departmentName || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Tanggal Dokumen (DocDate)
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateId(document.docDate)}
                    </div>
                  </div>
                </div>
              )}

              {document.docType === "PO" && (
                <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Vendor (CardCode &amp; CardName)
                    </div>
                    <div className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                      {document.cardName || "—"}
                    </div>
                    {document.cardCode && (
                      <CopyableMonoValue value={document.cardCode} />
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Ref. Vendor (NumAtCard)
                    </div>
                    <CopyableMonoValue value={document.numAtCard || "—"} />
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Delivery Date (DocDueDate)
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateId(document.docDueDate)}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                      DocDate: {formatDateId(document.docDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      OwnerCode / UserSign
                    </div>
                    <div className="mt-1 text-zinc-900 dark:text-zinc-100">
                      {document.ownerName || "—"}{" "}
                      {document.ownerCode !== null && (
                        <span className="font-mono text-[11px] text-zinc-400">
                          (Owner: {document.ownerCode})
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
                      UserSign:{" "}
                      <span className="font-mono">
                        {document.creatorName || "—"}
                        {document.userSign !== null
                          ? ` (${document.userSign})`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {document.docType === "GRPO" && (
                <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Vendor (CardCode &amp; CardName)
                    </div>
                    <div className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                      {document.cardName || "—"}
                    </div>
                    {document.cardCode && (
                      <CopyableMonoValue value={document.cardCode} />
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      No. Surat Jalan Vendor (NumAtCard)
                    </div>
                    <CopyableMonoValue value={document.numAtCard || "—"} />
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Tanggal Terima (DocDate)
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateId(document.docDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Catatan (Comments)
                    </div>
                    <div className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {document.comments || "—"}
                    </div>
                  </div>
                </div>
              )}

              {document.docType === "AP_INVOICE" && (
                <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Vendor (CardCode &amp; CardName)
                    </div>
                    <div className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
                      {document.cardName || "—"}
                    </div>
                    {document.cardCode && (
                      <CopyableMonoValue value={document.cardCode} />
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      No. Faktur Vendor (NumAtCard)
                    </div>
                    <CopyableMonoValue value={document.numAtCard || "—"} />
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Jatuh Tempo (DocDueDate)
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateId(document.docDueDate)}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                      Post: {formatDateId(document.docDate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Sudah Dibayar (PaidToDate)
                    </div>
                    <div className="mt-1 font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                      {document.docCur}{" "}
                      {formatNumber(document.paidToDate ?? 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Sisa Tagihan (Open Balance)
                    </div>
                    <div
                      className={cn(
                        "mt-1 font-mono font-semibold tabular-nums",
                        (remainingInvoice ?? 0) > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-zinc-500 dark:text-zinc-400"
                      )}
                    >
                      {document.docCur} {formatNumber(remainingInvoice ?? 0)}
                    </div>
                  </div>
                </div>
              )}

              {document.comments && document.docType !== "GRPO" && (
                <div className="mt-3 border-t border-zinc-200/70 pt-2.5 text-xs dark:border-white/[0.05]">
                  <span className="text-zinc-400 dark:text-zinc-500">
                    Comments:{" "}
                  </span>
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {document.comments}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* 2. Bagian Peta Relasi Database (Header & Line Level) */}
          <section className="space-y-2.5 border-b border-zinc-200 pb-5 dark:border-white/[0.06]">
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Peta Relasi Database
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {/* Dokumen Sumber (Base Document) */}
              <div className="rounded-lg border border-zinc-200 bg-zinc-50/40 p-3.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.02]">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Dokumen Sumber (BaseType / BaseEntry)
                </div>
                {baseRelations.length === 0 ? (
                  <p className="mt-2 text-zinc-400 dark:text-zinc-500">
                    Dokumen awal (tidak menarik dari Base Document)
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {baseRelations.map((rel) =>
                      rel.doc ? (
                        <button
                          key={rel.key}
                          type="button"
                          onClick={() => onSelectDocument(rel.doc!)}
                          className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-900 transition-colors hover:border-zinc-500 hover:bg-zinc-100 dark:border-white/[0.14] dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white/[0.3] dark:hover:bg-white/[0.06]"
                        >
                          <span>{rel.label}</span>
                          <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                        </button>
                      ) : (
                        <span
                          key={rel.key}
                          className="inline-flex items-center rounded border border-zinc-200 px-2.5 py-1 font-mono text-[11px] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400"
                        >
                          {rel.label}
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Dokumen Lanjutan (Target Document) */}
              <div className="rounded-lg border border-zinc-200 bg-zinc-50/40 p-3.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.02]">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Dokumen Lanjutan (TargetType / TrgetEntry)
                </div>
                {targetRelations.length === 0 ? (
                  <p className="mt-2 text-zinc-400 dark:text-zinc-500">
                    Belum ada dokumen lanjutan
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {targetRelations.map((rel) =>
                      rel.doc ? (
                        <button
                          key={rel.key}
                          type="button"
                          onClick={() => onSelectDocument(rel.doc!)}
                          className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-900 transition-colors hover:border-zinc-500 hover:bg-zinc-100 dark:border-white/[0.14] dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white/[0.3] dark:hover:bg-white/[0.06]"
                        >
                          <span>{rel.label}</span>
                          <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                        </button>
                      ) : (
                        <span
                          key={rel.key}
                          className="inline-flex items-center rounded border border-zinc-200 px-2.5 py-1 font-mono text-[11px] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400"
                        >
                          {rel.label}
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 3. Tabel Rincian Item dengan Toggle Kolom Teknis */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Rincian Item ({document.lines.length} baris)
              </h3>

              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-zinc-500 select-none hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={showTechnicalCols}
                  onChange={(e) => setShowTechnicalCols(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                />
                Tampilkan Kolom Teknis (BaseEntry/LineNum)
              </label>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-white/[0.06]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-zinc-400">
                  <tr>
                    <th className="px-3 py-2.5 whitespace-nowrap">
                      {showTechnicalCols ? "LineNum" : "#"}
                    </th>
                    <th className="px-3 py-2.5 whitespace-nowrap">ItemCode</th>
                    <th className="px-3 py-2.5">Dscription</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">
                      Quantity
                    </th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">
                      OpenQty
                    </th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">
                      Price
                    </th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">
                      LineTotal
                    </th>
                    <th className="px-3 py-2.5 whitespace-nowrap">WhsCode</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Project</th>
                    {showTechnicalCols && (
                      <>
                        <th className="px-3 py-2.5 whitespace-nowrap">
                          Base (Sumber)
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">
                          Target (Lanjutan)
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/[0.06]">
                  {document.lines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showTechnicalCols ? 11 : 9}
                        className="px-4 py-8 text-center text-zinc-400 dark:text-zinc-500"
                      >
                        Tidak ada baris item pada dokumen ini.
                      </td>
                    </tr>
                  ) : (
                    document.lines.map((line) => {
                      const baseKey =
                        line.baseType !== null && line.baseEntry !== null
                          ? `${line.baseType}:${line.baseEntry}`
                          : null;
                      const baseDoc = baseKey
                        ? docByKey.get(baseKey) ?? null
                        : null;
                      const basePrefix =
                        line.baseType !== null
                          ? OBJ_TYPE_LABELS[line.baseType] ??
                            `Obj ${line.baseType}`
                          : null;
                      const baseNumLabel = baseDoc
                        ? `#${baseDoc.docNum}`
                        : line.baseRef
                          ? `#${line.baseRef}`
                          : "";

                      const targetKey =
                        line.targetType !== null && line.trgetEntry !== null
                          ? `${line.targetType}:${line.trgetEntry}`
                          : null;
                      const targetDoc = targetKey
                        ? docByKey.get(targetKey) ?? null
                        : null;
                      const targetPrefix =
                        line.targetType !== null
                          ? OBJ_TYPE_LABELS[line.targetType] ??
                            `Obj ${line.targetType}`
                          : null;
                      const targetNumLabel = targetDoc
                        ? `#${targetDoc.docNum}`
                        : "";

                      return (
                        <tr
                          key={`${line.lineNum}-${line.visOrder}`}
                          className="transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums whitespace-nowrap text-zinc-400 dark:text-zinc-500">
                            {showTechnicalCols
                              ? line.lineNum
                              : line.visOrder + 1}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-medium whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                            {line.itemCode || "—"}
                          </td>
                          <td className="min-w-[190px] px-3 py-2.5 text-zinc-700 dark:text-zinc-200">
                            {line.dscription}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                            {formatNumber(line.quantity)}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap",
                              line.openQty > 0 && document.status === "open"
                                ? "font-medium text-amber-600 dark:text-amber-400"
                                : "text-zinc-500 dark:text-zinc-400"
                            )}
                          >
                            {formatNumber(line.openQty)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                            {formatNumber(line.price)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                            {formatNumber(line.lineTotal)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                            {line.whsCode || "—"}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                            {line.project || "—"}
                          </td>

                          {showTechnicalCols && (
                            <>
                              <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                                {basePrefix && line.baseEntry !== null ? (
                                  baseDoc ? (
                                    <button
                                      type="button"
                                      onClick={() => onSelectDocument(baseDoc)}
                                      className="text-left text-zinc-700 underline-offset-2 hover:text-zinc-950 hover:underline dark:text-zinc-300 dark:hover:text-zinc-50"
                                    >
                                      {basePrefix} {baseNumLabel} (Entry:{" "}
                                      {line.baseEntry}
                                      {line.baseLine !== null
                                        ? ` · Line: ${line.baseLine}`
                                        : ""}
                                      )
                                    </button>
                                  ) : (
                                    <span>
                                      {basePrefix} {baseNumLabel} (Entry:{" "}
                                      {line.baseEntry}
                                      {line.baseLine !== null
                                        ? ` · Line: ${line.baseLine}`
                                        : ""}
                                      )
                                    </span>
                                  )
                                ) : (
                                  "—"
                                )}
                              </td>

                              <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                                {targetPrefix && line.trgetEntry !== null ? (
                                  targetDoc ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onSelectDocument(targetDoc)
                                      }
                                      className="text-left text-zinc-700 underline-offset-2 hover:text-zinc-950 hover:underline dark:text-zinc-300 dark:hover:text-zinc-50"
                                    >
                                      {targetPrefix} {targetNumLabel} (Entry:{" "}
                                      {line.trgetEntry})
                                    </button>
                                  ) : (
                                    <span>
                                      {targetPrefix} (Entry: {line.trgetEntry})
                                    </span>
                                  )
                                ) : (
                                  "—"
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Footer Ringkasan */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-6 py-3 text-xs dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-5 tabular-nums text-zinc-500 dark:text-zinc-400">
            <span>
              Baris:{" "}
              <strong className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                {document.lines.length}
              </strong>
            </span>
            <span>
              Total Qty:{" "}
              <strong className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                {formatNumber(totalQty)}
              </strong>
            </span>
            <span>
              OpenQty:{" "}
              <strong className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                {formatNumber(totalOpenQty)}
              </strong>
            </span>
          </div>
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
