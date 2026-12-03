"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, LocateFixed, X } from "lucide-react";
import { SqlCodeViewer } from "@/components/rules/SqlCodeViewer";
import { useDrawerReveal } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  FormattedSearchRule,
  StoredProcedureRule,
  ViewRule,
} from "@/types/sap-rules";

export type SelectedRuleItem =
  | { kind: "sp"; item: StoredProcedureRule }
  | { kind: "view"; item: ViewRule }
  | { kind: "fms"; item: FormattedSearchRule };

interface RuleDetailDrawerProps {
  selected: SelectedRuleItem | null;
  searchQuery: string;
  onNoteSaved: (objectName: string, note: string | null) => void;
  onClose: () => void;
}

export function RuleDetailDrawer({
  selected,
  searchQuery,
  onNoteSaved,
  onClose,
}: RuleDetailDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const initialNote =
    selected?.kind === "sp" ? selected.item.manualNote ?? "" : "";
  const [noteDraft, setNoteDraft] = useState(initialNote);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [jumpLine, setJumpLine] = useState<number | null>(null);
  const [jumpTrigger, setJumpTrigger] = useState(0);

  useDrawerReveal(panelRef, backdropRef, Boolean(selected));

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, onClose]);

  if (!selected) return null;

  const handleSaveNote = async () => {
    if (selected.kind !== "sp") return;
    setSavingNote(true);
    setNoteError(null);
    setNoteSavedToast(false);

    try {
      const res = await fetch("/api/rules/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          objectName: selected.item.fullName,
          objectType: "PROCEDURE",
          note: noteDraft,
        }),
      });
      const payload = (await res.json()) as {
        objectName?: string;
        note?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setNoteError(payload.error ?? "Gagal menyimpan catatan.");
      } else {
        onNoteSaved(selected.item.fullName, payload.note ?? null);
        setNoteSavedToast(true);
        setTimeout(() => setNoteSavedToast(false), 1800);
      }
    } catch {
      setNoteError("Gagal menghubungi server lokal.");
    } finally {
      setSavingNote(false);
    }
  };

  const title =
    selected.kind === "fms"
      ? selected.item.queryName
      : selected.item.fullName;

  const subtitle =
    selected.kind === "sp"
      ? selected.item.category === "core"
        ? `SP Bawaan SAP · Diubah ${new Date(selected.item.modifyDate).toLocaleDateString("id-ID")}`
        : `SP Custom · Diubah ${new Date(selected.item.modifyDate).toLocaleDateString("id-ID")}`
      : selected.kind === "view"
        ? `SQL View · Diubah ${new Date(selected.item.modifyDate).toLocaleDateString("id-ID")}`
        : `FMS Form ${selected.item.formId} (${selected.item.formLabel}) · Item ${selected.item.itemId}${selected.item.colId ? ` · Col ${selected.item.colId}` : ""}`;

  const detectedTables = selected.item.detectedTables;
  const detectedModules = selected.item.detectedModules;
  const detectedObjects =
    selected.kind === "sp" ? selected.item.detectedObjects : [];
  const objectTypeBlocks =
    selected.kind === "sp" ? selected.item.objectTypeBlocks : [];

  const sqlCode =
    selected.kind === "fms"
      ? selected.item.sqlQuery
      : selected.item.definition;

  const restricted =
    selected.kind === "fms" ? false : selected.item.definitionRestricted;

  return (
    <div
      ref={backdropRef}
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rule-drawer-title"
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-4xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#0D0D0F]"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
          <div className="min-w-0">
            <div className="font-mono text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {subtitle}
            </div>
            <h2
              id="rule-drawer-title"
              className="mt-0.5 truncate font-mono text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel kode"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
          {/* Info Khusus FMS */}
          {selected.kind === "fms" && (
            <div className="grid gap-4 border-b border-zinc-200 pb-4 dark:border-white/[0.06] sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  FormID
                </div>
                <div className="mt-1 font-mono text-zinc-900 dark:text-zinc-100">
                  {selected.item.formId} · {selected.item.formLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  Item / Kolom
                </div>
                <div className="mt-1 font-mono text-zinc-900 dark:text-zinc-100">
                  {selected.item.itemId}
                  {selected.item.colId ? ` / ${selected.item.colId}` : ""}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  Pemicu Refresh
                </div>
                <div className="mt-1 text-zinc-900 dark:text-zinc-100">
                  {selected.item.refreshMode}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  Kategori OUQR
                </div>
                <div className="mt-1 text-zinc-900 dark:text-zinc-100">
                  {selected.item.categoryName ?? "—"}
                </div>
              </div>
            </div>
          )}

          {/* Deteksi Tabel & Modul Otomatis */}
          <div className="space-y-2.5 border-b border-zinc-200 pb-4 dark:border-white/[0.06]">
            <div className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              Deteksi Otomatis Modul &amp; Tabel SAP
            </div>

            {detectedTables.length === 0 && detectedObjects.length === 0 ? (
              <p className="text-zinc-400 dark:text-zinc-500">
                Tidak ada tabel atau object_type standar SAP yang terdeteksi
                secara langsung.
              </p>
            ) : (
              <div className="space-y-2">
                {detectedModules.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      Modul:
                    </span>
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {detectedModules.join(" · ")}
                    </span>
                  </div>
                )}

                {detectedTables.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {detectedTables.map((tbl) => (
                      <span
                        key={tbl}
                        className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300"
                      >
                        {tbl}
                      </span>
                    ))}
                  </div>
                )}

                {detectedObjects.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {detectedObjects.map((obj) => (
                      <span
                        key={obj.token}
                        className="rounded border border-zinc-200 px-2 py-0.5 font-mono text-[11px] text-zinc-600 dark:border-white/[0.08] dark:text-zinc-300"
                      >
                        {obj.token} → {obj.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Catatan Manual Fungsi SP (SQLite Lokal) */}
          {selected.kind === "sp" && (
            <div className="space-y-2 border-b border-zinc-200 pb-4 dark:border-white/[0.06]">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="sp-manual-note"
                  className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                >
                  Catatan Fungsi (Tersimpan Lokal di SQLite)
                </label>
                {noteSavedToast && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3 w-3" />
                    Catatan disimpan
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="sp-manual-note"
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Contoh: Validasi blokir PO jika nilai melebihi budget BOM..."
                  className="h-9 flex-1 rounded-md border border-zinc-200 bg-zinc-50/70 px-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveNote()}
                  disabled={savingNote}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  {savingNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Simpan Catatan"
                  )}
                </button>
              </div>
              {noteError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400">
                  {noteError}
                </p>
              )}
            </div>
          )}

          {/* Quick Jump Blok @object_type (SP TransactionNotification / Custom SP) */}
          {selected.kind === "sp" && objectTypeBlocks.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                  Lompat Cepat Blok Validasi @object_type ({objectTypeBlocks.length})
                </span>
                <span className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                  Klik modul untuk melompat ke baris SQL
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {objectTypeBlocks.map((block) => {
                  const isActiveJump = jumpLine === block.lineNumber;
                  return (
                    <button
                      key={block.id}
                      type="button"
                      title={`${block.preview} (Baris ${block.lineNumber})`}
                      onClick={() => {
                        setJumpLine(block.lineNumber);
                        setJumpTrigger((n) => n + 1);
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors",
                        isActiveJump
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-white/[0.2] dark:hover:bg-white/[0.06]"
                      )}
                    >
                      <LocateFixed className="h-3 w-3 shrink-0 opacity-70" />
                      <span>{block.label}</span>
                      <span className="tabular-nums opacity-60">
                        · L{block.lineNumber}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pratinjau Kode SQL */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              Kode SQL (Read-Only)
            </div>
            <SqlCodeViewer
              code={sqlCode}
              highlightQuery={searchQuery}
              restricted={restricted}
              scrollToLine={jumpLine}
              scrollTrigger={jumpTrigger}
            />
          </div>
        </div>

        {/* Footer */}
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
