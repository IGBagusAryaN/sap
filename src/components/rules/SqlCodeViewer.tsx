"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface SqlCodeViewerProps {
  code: string | null;
  highlightQuery?: string;
  restricted?: boolean;
  scrollToLine?: number | null;
  scrollTrigger?: number;
}

type TokenType =
  | "comment"
  | "string"
  | "keyword"
  | "variable"
  | "number"
  | "plain";

interface Token {
  type: TokenType;
  text: string;
}

const TSQL_KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "INNER",
  "LEFT",
  "RIGHT",
  "FULL",
  "OUTER",
  "JOIN",
  "ON",
  "AS",
  "AND",
  "OR",
  "NOT",
  "IN",
  "IS",
  "NULL",
  "EXISTS",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "IF",
  "BEGIN",
  "DECLARE",
  "SET",
  "CREATE",
  "ALTER",
  "PROC",
  "PROCEDURE",
  "VIEW",
  "FUNCTION",
  "RETURNS",
  "RETURN",
  "WITH",
  "NOLOCK",
  "TOP",
  "DISTINCT",
  "ORDER",
  "BY",
  "GROUP",
  "HAVING",
  "UNION",
  "ALL",
  "EXEC",
  "EXECUTE",
  "INTO",
  "VALUES",
  "INSERT",
  "UPDATE",
  "DELETE",
  "LIKE",
  "BETWEEN",
  "CAST",
  "CONVERT",
  "ISNULL",
  "COALESCE",
  "COUNT",
  "SUM",
  "MIN",
  "MAX",
  "AVG",
  "ASC",
  "DESC",
  "WHILE",
  "BREAK",
  "CONTINUE",
  "TRY",
  "CATCH",
  "THROW",
  "RAISERROR",
  "GO",
  "NVARCHAR",
  "VARCHAR",
  "INT",
  "NUMERIC",
  "DECIMAL",
  "DATETIME",
  "BIT",
]);

const TOKEN_REGEX =
  /(--[^\n]*|\/\*[\s\S]*?\*\/|N?'(?:''|[^'])*'|@{1,2}[A-Za-z_][A-Za-z0-9_]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function tokenizeSqlLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: "plain",
        text: line.slice(lastIndex, match.index),
      });
    }

    const raw = match[0];
    let type: TokenType = "plain";

    if (raw.startsWith("--") || raw.startsWith("/*")) {
      type = "comment";
    } else if (raw.startsWith("'") || raw.startsWith("N'")) {
      type = "string";
    } else if (raw.startsWith("@")) {
      type = "variable";
    } else if (/^\d/.test(raw)) {
      type = "number";
    } else if (TSQL_KEYWORDS.has(raw.toUpperCase())) {
      type = "keyword";
    }

    tokens.push({ type, text: raw });
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: "plain", text: line.slice(lastIndex) });
  }

  return tokens;
}

function renderWithSearchMatch(text: string, query: string): ReactNode {
  if (!query) return text;
  const qLower = query.toLowerCase();
  const textLower = text.toLowerCase();

  let cursor = 0;
  let idx = textLower.indexOf(qLower, cursor);
  if (idx === -1) return text;

  const parts: ReactNode[] = [];
  let partKey = 0;

  while (idx !== -1) {
    if (idx > cursor) {
      parts.push(text.slice(cursor, idx));
    }
    parts.push(
      <mark
        key={partKey++}
        className="rounded-xs bg-amber-300/75 px-0.5 text-zinc-950 dark:bg-amber-400/35 dark:text-amber-100"
      >
        {text.slice(idx, idx + query.length)}
      </mark>
    );
    cursor = idx + query.length;
    idx = textLower.indexOf(qLower, cursor);
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return <>{parts}</>;
}

const TOKEN_CLASSES: Record<TokenType, string> = {
  comment: "text-zinc-400 italic dark:text-zinc-500",
  string: "text-emerald-700 dark:text-emerald-400",
  keyword: "font-semibold text-zinc-950 dark:text-zinc-100",
  variable: "text-sky-700 dark:text-sky-400",
  number: "text-amber-700 dark:text-amber-300",
  plain: "text-zinc-700 dark:text-zinc-300",
};

export function SqlCodeViewer({
  code,
  highlightQuery = "",
  restricted = false,
  scrollToLine = null,
  scrollTrigger = 0,
}: SqlCodeViewerProps) {
  const [copied, setCopied] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const lineRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());
  const autoScrolledQueryRef = useRef<string>("");

  const lines = useMemo(() => {
    if (!code) return [];
    return code.replace(/\r\n/g, "\n").split("\n");
  }, [code]);

  const trimmedQuery = highlightQuery.trim();

  const matchedLineNumbers = useMemo(() => {
    if (!trimmedQuery) return [] as number[];
    const qLower = trimmedQuery.toLowerCase();
    const hits: number[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(qLower)) {
        hits.push(i + 1);
      }
    }
    return hits;
  }, [lines, trimmedQuery]);

  const matchedLineSet = useMemo(
    () => new Set(matchedLineNumbers),
    [matchedLineNumbers]
  );

  const scrollRowIntoView = useCallback((lineNumber: number) => {
    const rowEl = lineRefs.current.get(lineNumber);
    if (!rowEl) return;
    rowEl.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  // Auto-scroll ke kemunculan pertama saat dibuka dengan query pencarian aktif
  useEffect(() => {
    if (!trimmedQuery || matchedLineNumbers.length === 0) {
      autoScrolledQueryRef.current = "";
      return;
    }

    const signature = `${trimmedQuery}:${lines.length}`;
    if (autoScrolledQueryRef.current === signature) return;
    autoScrolledQueryRef.current = signature;

    const timer = setTimeout(() => {
      setActiveMatchIdx(0);
      scrollRowIntoView(matchedLineNumbers[0]);
    }, 60);

    return () => clearTimeout(timer);
  }, [lines.length, matchedLineNumbers, scrollRowIntoView, trimmedQuery]);

  // Scroll ke baris target saat tombol Quick Jump @object_type diklik
  useEffect(() => {
    if (!scrollToLine || scrollTrigger === 0) return;
    const timer = setTimeout(() => {
      scrollRowIntoView(scrollToLine);
    }, 20);
    return () => clearTimeout(timer);
  }, [scrollRowIntoView, scrollToLine, scrollTrigger]);

  const handleJumpMatch = useCallback(
    (direction: 1 | -1) => {
      if (matchedLineNumbers.length === 0) return;
      const nextIdx =
        (activeMatchIdx + direction + matchedLineNumbers.length) %
        matchedLineNumbers.length;
      setActiveMatchIdx(nextIdx);
      scrollRowIntoView(matchedLineNumbers[nextIdx]);
    },
    [activeMatchIdx, matchedLineNumbers, scrollRowIntoView]
  );

  const handleCopy = useCallback(async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Abaikan error clipboard
    }
  }, [code]);

  if (restricted || code === null) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-6 text-xs text-zinc-500 dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-zinc-400">
        Definisi kode SQL tidak dapat ditampilkan karena akun SQL Server belum
        memiliki hak akses <code className="font-mono">VIEW DEFINITION</code>.
      </div>
    );
  }

  const activeSearchLine =
    matchedLineNumbers.length > 0
      ? matchedLineNumbers[activeMatchIdx] ?? matchedLineNumbers[0]
      : null;

  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50/70 dark:border-white/[0.08] dark:bg-[#09090B]">
      {/* Toolbar Atas */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3.5 py-2 text-[11px] dark:border-white/[0.06]">
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
            T-SQL · {lines.length} baris
          </span>

          {matchedLineNumbers.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-amber-700 dark:text-amber-300">
                {matchedLineNumbers.length} baris cocok
              </span>
              <button
                type="button"
                onClick={() => handleJumpMatch(-1)}
                title="Kemunculan sebelumnya"
                aria-label="Kemunculan sebelumnya"
                className="rounded border border-zinc-200 p-0.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
              >
                <ChevronUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleJumpMatch(1)}
                title="Kemunculan berikutnya"
                aria-label="Kemunculan berikutnya"
                className="rounded border border-zinc-200 p-0.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              Tersalin
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Salin SQL
            </>
          )}
        </button>
      </div>

      {/* Isi Kode dengan Nomor Baris */}
      <div className="max-h-[55vh] overflow-auto py-3 font-mono text-[11.5px] leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => {
              const lineNumber = idx + 1;
              const tokens = tokenizeSqlLine(line);
              const isMatchedLine = matchedLineSet.has(lineNumber);
              const isActiveSearchLine = activeSearchLine === lineNumber;
              const isJumpTarget = scrollToLine === lineNumber;

              return (
                <tr
                  key={lineNumber}
                  ref={(el) => {
                    if (el) {
                      lineRefs.current.set(lineNumber, el);
                    } else {
                      lineRefs.current.delete(lineNumber);
                    }
                  }}
                  className={cn(
                    "transition-colors",
                    isJumpTarget
                      ? "bg-zinc-200/80 dark:bg-white/[0.1]"
                      : isActiveSearchLine
                        ? "bg-amber-500/15 dark:bg-amber-400/15"
                        : isMatchedLine
                          ? "bg-amber-500/8 dark:bg-amber-400/8"
                          : "hover:bg-zinc-200/40 dark:hover:bg-white/[0.03]"
                  )}
                >
                  <td
                    className={cn(
                      "w-12 select-none pr-3 pl-3.5 text-right tabular-nums",
                      isJumpTarget || isMatchedLine
                        ? "font-semibold text-zinc-900 dark:text-zinc-100"
                        : "text-zinc-400 dark:text-zinc-600"
                    )}
                  >
                    {lineNumber}
                  </td>
                  <td className="pr-4 whitespace-pre">
                    {tokens.length === 0 ? (
                      "\u00A0"
                    ) : (
                      tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={cn(TOKEN_CLASSES[tok.type])}>
                          {renderWithSearchMatch(tok.text, trimmedQuery)}
                        </span>
                      ))
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
