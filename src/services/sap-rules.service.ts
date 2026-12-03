import { localDb } from "@/lib/db/local-db";
import {
  executeSapReadOnlyQuery,
  getActiveSessionConfig,
  mssqlTypes,
  type SapQueryParam,
} from "@/lib/db/sap-client";
import {
  analyzeObjectTypeBlocks,
  analyzeSqlDefinition,
  resolveSapFormLabel,
  resolveSapFormModule,
} from "@/lib/sap/sql-analyzer";
import type {
  FormattedSearchRule,
  SapRulesExploreResponse,
  StoredProcedureRule,
  ViewRule,
} from "@/types/sap-rules";

interface ProcedureRow extends Record<string, unknown> {
  objectId: number;
  schemaName: string | null;
  name: string;
  modifyDate: Date | string;
  definition: string | null;
}

interface ViewRow extends Record<string, unknown> {
  objectId: number;
  schemaName: string | null;
  name: string;
  modifyDate: Date | string;
  definition: string | null;
}

interface FmsRow extends Record<string, unknown> {
  indexId: number;
  formId: string | null;
  itemId: string | null;
  colId: string | null;
  fieldId: string | null;
  actionT: number | null;
  refreshFlag: string | null;
  forceRefreshFlag: string | null;
  byFieldFlag: string | null;
  queryId: number | null;
  queryName: string | null;
  categoryName: string | null;
  sqlQuery: string | null;
}

const CORE_SP_ROLES: Record<string, string> = {
  SBO_SP_TransactionNotification:
    "Validasi utama sebelum transaksi dokumen disimpan di SAP B1",
  SBO_SP_PostTransactionNotice:
    "Pemicu aksi/notifikasi setelah transaksi berhasil disimpan di SAP B1",
};

function toIsoDate(value: Date | string | null): string {
  if (!value) return new Date(0).toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date(0).toISOString()
    : date.toISOString();
}

function formatRefreshMode(
  refreshFlag: string | null,
  forceRefresh: string | null,
  byField: string | null,
  fieldId: string | null
): string {
  if ((refreshFlag ?? "").toUpperCase() === "Y") {
    if ((byField ?? "").toUpperCase() === "Y" && fieldId) {
      return `Auto Refresh saat ubah ${fieldId}`;
    }
    if ((forceRefresh ?? "").toUpperCase() === "Y") {
      return "Auto Refresh (Force)";
    }
    return "Auto Refresh";
  }
  return "Manual (Shift+F2)";
}

export async function exploreSapRules(
  rawQuery = ""
): Promise<SapRulesExploreResponse> {
  const session = await getActiveSessionConfig();

  const searchQuery = rawQuery.trim();
  const likeParam: SapQueryParam = {
    name: "q",
    type: mssqlTypes.NVarChar(200),
    value: searchQuery ? `%${searchQuery}%` : null,
  };

  const warnings: string[] = [];

  // Ambil catatan manual dari SQLite lokal
  const localNotes = await localDb.ruleNote.findMany();
  const noteByObjectName = new Map<string, string>(
    localNotes.map((n) => [n.objectName.toLowerCase(), n.note])
  );

  // Query 1: Stored Procedures (sys.procedures + sys.sql_modules)
  const spSql = `
    SELECT TOP (300)
      P.object_id AS objectId,
      CAST(SCHEMA_NAME(P.schema_id) AS NVARCHAR(128)) AS schemaName,
      CAST(P.name AS NVARCHAR(128)) AS name,
      P.modify_date AS modifyDate,
      CAST(M.definition AS NVARCHAR(MAX)) AS definition
    FROM sys.procedures P WITH (NOLOCK)
    LEFT JOIN sys.sql_modules M WITH (NOLOCK) ON P.object_id = M.object_id
    WHERE P.is_ms_shipped = 0
    ORDER BY
      CASE
        WHEN P.name = 'SBO_SP_TransactionNotification' THEN 0
        WHEN P.name = 'SBO_SP_PostTransactionNotice' THEN 1
        WHEN P.name LIKE 'SBO_SP_%' THEN 2
        ELSE 3
      END,
      P.name ASC
  `;

  // Query 2: Views (sys.views + sys.sql_modules)
  const viewsSql = `
    SELECT TOP (300)
      V.object_id AS objectId,
      CAST(SCHEMA_NAME(V.schema_id) AS NVARCHAR(128)) AS schemaName,
      CAST(V.name AS NVARCHAR(128)) AS name,
      V.modify_date AS modifyDate,
      CAST(M.definition AS NVARCHAR(MAX)) AS definition
    FROM sys.views V WITH (NOLOCK)
    LEFT JOIN sys.sql_modules M WITH (NOLOCK) ON V.object_id = M.object_id
    WHERE V.is_ms_shipped = 0
      AND (
        @q IS NULL
        OR V.name LIKE @q
        OR SCHEMA_NAME(V.schema_id) LIKE @q
        OR M.definition LIKE @q
      )
    ORDER BY V.name ASC
  `;

  // Query 3: Formatted Search (CSHS + OUQR + OQCN)
  const fmsSql = `
    SELECT TOP (300)
      C.IndexID AS indexId,
      CAST(C.FormID AS NVARCHAR(50)) AS formId,
      CAST(C.ItemID AS NVARCHAR(50)) AS itemId,
      CAST(C.ColID AS NVARCHAR(50)) AS colId,
      CAST(C.FieldID AS NVARCHAR(50)) AS fieldId,
      C.ActionT AS actionT,
      C.Refresh AS refreshFlag,
      C.FrceRfrsh AS forceRefreshFlag,
      C.ByField AS byFieldFlag,
      C.QueryId AS queryId,
      CAST(Q.QName AS NVARCHAR(150)) AS queryName,
      CAST(CAT.CatName AS NVARCHAR(100)) AS categoryName,
      CAST(Q.QString AS NVARCHAR(MAX)) AS sqlQuery
    FROM dbo.CSHS C WITH (NOLOCK)
    LEFT JOIN dbo.OUQR Q WITH (NOLOCK) ON C.QueryId = Q.IntrnalKey
    LEFT JOIN dbo.OQCN CAT WITH (NOLOCK) ON Q.QCategory = CAT.CategoryId
    WHERE (
      @q IS NULL
      OR C.FormID LIKE @q
      OR C.ItemID LIKE @q
      OR C.ColID LIKE @q
      OR Q.QName LIKE @q
      OR Q.QString LIKE @q
    )
    ORDER BY C.FormID ASC, C.ItemID ASC, C.ColID ASC
  `;

  const [spResult, viewResult, fmsResult] = await Promise.all([
    executeSapReadOnlyQuery<ProcedureRow>(spSql, [], session)
      .then((rows) => ({ ok: true as const, rows }))
      .catch((err) => ({
        ok: false as const,
        error:
          err instanceof Error
            ? err.message
            : "Akses ke sys.procedures dibatasi.",
      })),
    executeSapReadOnlyQuery<ViewRow>(viewsSql, [likeParam], session)
      .then((rows) => ({ ok: true as const, rows }))
      .catch((err) => ({
        ok: false as const,
        error:
          err instanceof Error ? err.message : "Akses ke sys.views dibatasi.",
      })),
    executeSapReadOnlyQuery<FmsRow>(fmsSql, [likeParam], session)
      .then((rows) => ({ ok: true as const, rows }))
      .catch((err) => ({
        ok: false as const,
        error:
          err instanceof Error
            ? err.message
            : "Akses ke CSHS/OUQR dibatasi.",
      })),
  ]);

  if (!spResult.ok) {
    warnings.push(`Stored Procedures: ${spResult.error}`);
  }
  if (!viewResult.ok) {
    warnings.push(`Views: ${viewResult.error}`);
  }
  if (!fmsResult.ok) {
    warnings.push(`Formatted Search (CSHS/OUQR): ${fmsResult.error}`);
  }

  let hasRestrictedDefinitions = false;
  const searchLower = searchQuery.toLowerCase();

  const procedures: StoredProcedureRule[] = [];
  if (spResult.ok) {
    for (const row of spResult.rows) {
      const schemaName = row.schemaName ?? "dbo";
      const fullName = `${schemaName}.${row.name}`;
      const isCore = row.name.toUpperCase().startsWith("SBO_SP_");
      const definition = row.definition ?? null;

      if (definition === null) {
        hasRestrictedDefinitions = true;
      }

      const analysis = analyzeSqlDefinition(definition);
      const objectTypeBlocks = analyzeObjectTypeBlocks(definition);
      const manualNote =
        noteByObjectName.get(fullName.toLowerCase()) ??
        noteByObjectName.get(row.name.toLowerCase()) ??
        null;

      const nameMatches = searchLower
        ? row.name.toLowerCase().includes(searchLower) ||
          fullName.toLowerCase().includes(searchLower)
        : false;
      const codeMatches = searchLower
        ? (definition ?? "").toLowerCase().includes(searchLower)
        : false;

      if (searchLower) {
        const matchesSp =
          nameMatches ||
          codeMatches ||
          (manualNote ?? "").toLowerCase().includes(searchLower) ||
          analysis.detectedTables.some((t) =>
            t.toLowerCase().includes(searchLower)
          );

        if (!matchesSp) continue;
      }

      procedures.push({
        objectId: Number(row.objectId),
        schemaName,
        name: row.name,
        fullName,
        category: isCore ? "core" : "custom",
        coreRole: CORE_SP_ROLES[row.name] ?? null,
        modifyDate: toIsoDate(row.modifyDate),
        definition,
        definitionRestricted: definition === null,
        detectedTables: analysis.detectedTables,
        detectedObjects: analysis.detectedObjects,
        detectedModules: analysis.detectedModules,
        objectTypeBlocks,
        matchedInCode: Boolean(searchLower && codeMatches),
        manualNote,
      });
    }
  }

  const views: ViewRule[] = [];
  if (viewResult.ok) {
    for (const row of viewResult.rows) {
      const schemaName = row.schemaName ?? "dbo";
      const fullName = `${schemaName}.${row.name}`;
      const definition = row.definition ?? null;

      if (definition === null) {
        hasRestrictedDefinitions = true;
      }

      const analysis = analyzeSqlDefinition(definition);
      const codeMatches = searchLower
        ? (definition ?? "").toLowerCase().includes(searchLower)
        : false;

      views.push({
        objectId: Number(row.objectId),
        schemaName,
        name: row.name,
        fullName,
        modifyDate: toIsoDate(row.modifyDate),
        definition,
        definitionRestricted: definition === null,
        detectedTables: analysis.detectedTables,
        detectedModules: analysis.detectedModules,
        matchedInCode: Boolean(searchLower && codeMatches),
      });
    }
  }

  const formattedSearches: FormattedSearchRule[] = [];
  if (fmsResult.ok) {
    for (const row of fmsResult.rows) {
      const formId = (row.formId ?? "").trim();
      const itemId = (row.itemId ?? "").trim();
      const colId = row.colId && row.colId !== "-1" ? row.colId.trim() : null;
      const sqlQuery = row.sqlQuery ?? null;
      const analysis = analyzeSqlDefinition(sqlQuery);
      const formModule = formId ? resolveSapFormModule(formId) : null;
      const modules = Array.from(
        new Set([
          ...analysis.detectedModules,
          ...(formModule ? [formModule] : []),
        ])
      ).sort();
      const codeMatches = searchLower
        ? (sqlQuery ?? "").toLowerCase().includes(searchLower)
        : false;

      formattedSearches.push({
        indexId: Number(row.indexId),
        formId: formId || "—",
        formLabel: formId ? resolveSapFormLabel(formId) : "—",
        itemId: itemId || "—",
        colId,
        fieldId: row.fieldId?.trim() || null,
        refreshMode: formatRefreshMode(
          row.refreshFlag,
          row.forceRefreshFlag,
          row.byFieldFlag,
          row.fieldId
        ),
        queryId: row.queryId !== null ? Number(row.queryId) : null,
        queryName: row.queryName?.trim() || "(Query tidak ditemukan di OUQR)",
        categoryName: row.categoryName?.trim() || null,
        sqlQuery,
        detectedTables: analysis.detectedTables,
        detectedModules: modules,
        matchedInCode: Boolean(searchLower && codeMatches),
      });
    }
  }

  if (hasRestrictedDefinitions) {
    warnings.push(
      "Sebagian isi kode SQL bernilai NULL karena login SQL Server tidak memiliki izin VIEW DEFINITION."
    );
  }

  return {
    searchQuery,
    procedures,
    views,
    formattedSearches,
    warnings,
  };
}
