import {
  executeSapReadOnlyQuery,
  mssqlTypes,
  type SapQueryParam,
} from "@/lib/db/sap-client";
import type {
  P2PDocumentType,
  P2PLinkEdge,
  P2PStageBucket,
  P2PTraceResult,
  SapDocumentLine,
  SapDocumentStatus,
  TracedDocumentNode,
  TracerSearchParams,
} from "@/types/sap-tracer";

interface StageConfig {
  docType: P2PDocumentType;
  objType: number;
  label: string;
  headerTable: string;
  lineTable: string;
}

const P2P_STAGES: readonly StageConfig[] = [
  {
    docType: "PR",
    objType: 1470000113,
    label: "Purchase Request (PR)",
    headerTable: "OPRQ",
    lineTable: "PRQ1",
  },
  {
    docType: "PO",
    objType: 22,
    label: "Purchase Order (PO)",
    headerTable: "OPOR",
    lineTable: "POR1",
  },
  {
    docType: "GRPO",
    objType: 20,
    label: "Goods Receipt PO (GRPO)",
    headerTable: "OPDN",
    lineTable: "PDN1",
  },
  {
    docType: "AP_INVOICE",
    objType: 18,
    label: "A/P Invoice",
    headerTable: "OPCH",
    lineTable: "PCH1",
  },
] as const;

const STAGE_BY_TYPE = new Map<P2PDocumentType, StageConfig>(
  P2P_STAGES.map((stage) => [stage.docType, stage])
);

const STAGE_BY_OBJ_TYPE = new Map<number, StageConfig>(
  P2P_STAGES.map((stage) => [stage.objType, stage])
);

const MAX_DOCUMENTS = 60;
const MAX_SEED_RESULTS = 15;

interface HeaderRow extends Record<string, unknown> {
  DocEntry: number;
  DocNum: number;
  Series: number | null;
  SeriesName: string | null;
  DocStatus: string | null;
  CANCELED: string | null;
  DocDate: Date | string;
  DocDueDate: Date | string | null;
  CardCode: string | null;
  CardName: string | null;
  NumAtCard: string | null;
  Project: string | null;
  UserSign: number | null;
  CreatorName: string | null;
  OwnerCode: number | null;
  OwnerName: string | null;
  ReqName?: string | null;
  ReqDate?: Date | string | null;
  DepartmentName?: string | null;
  DocCur: string | null;
  DocTotal: number | null;
  PaidToDate?: number | null;
  Comments: string | null;
}

interface LineRow extends Record<string, unknown> {
  DocEntry: number;
  LineNum: number;
  VisOrder: number;
  ItemCode: string | null;
  Dscription: string | null;
  Quantity: number | null;
  OpenQty: number | null;
  Price: number | null;
  Currency: string | null;
  LineTotal: number | null;
  WhsCode: string | null;
  Project: string | null;
  LineStatus: string | null;
  BaseRef: string | null;
  BaseType: number | null;
  BaseEntry: number | null;
  BaseLine: number | null;
  TargetType: number | null;
  TrgetEntry: number | null;
}

interface DocEntryRow extends Record<string, unknown> {
  DocEntry: number;
}

function buildIntInClause(
  prefix: string,
  values: number[]
): { placeholders: string; params: SapQueryParam[] } {
  const unique = Array.from(new Set(values.filter((v) => Number.isInteger(v))));
  const params: SapQueryParam[] = unique.map((val, idx) => ({
    name: `${prefix}${idx}`,
    type: mssqlTypes.Int,
    value: val,
  }));
  const placeholders = params.map((p) => `@${p.name}`).join(", ");
  return { placeholders, params };
}

function resolveDocumentStatus(
  docStatus: string | null,
  canceled: string | null
): { status: SapDocumentStatus; label: string } {
  if ((canceled ?? "").toUpperCase() === "Y") {
    return { status: "canceled", label: "Dibatalkan" };
  }
  if ((docStatus ?? "").toUpperCase() === "C") {
    return { status: "closed", label: "Ditutup" };
  }
  return { status: "open", label: "Terbuka" };
}

function formatDateIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function makeDocKey(objType: number, docEntry: number): string {
  return `${objType}:${docEntry}`;
}

async function fetchSeedDocEntries(
  stage: StageConfig,
  mode: TracerSearchParams["mode"],
  query: string
): Promise<number[]> {
  if (mode === "docNum") {
    const docNum = Number.parseInt(query, 10);
    const sql = `
      SELECT TOP (${MAX_SEED_RESULTS}) H.DocEntry
      FROM dbo.${stage.headerTable} H WITH (NOLOCK)
      WHERE H.DocNum = @docNum
      ORDER BY H.DocEntry DESC
    `;
    const rows = await executeSapReadOnlyQuery<DocEntryRow>(sql, [
      { name: "docNum", type: mssqlTypes.Int, value: docNum },
    ]);
    return rows.map((r) => Number(r.DocEntry));
  }

  const sql = `
    SELECT TOP (${MAX_SEED_RESULTS}) H.DocEntry
    FROM dbo.${stage.headerTable} H WITH (NOLOCK)
    WHERE H.Project = @project
       OR EXISTS (
         SELECT 1
         FROM dbo.${stage.lineTable} L WITH (NOLOCK)
         WHERE L.DocEntry = H.DocEntry
           AND L.Project = @project
       )
    ORDER BY H.DocDate DESC, H.DocEntry DESC
  `;
  const rows = await executeSapReadOnlyQuery<DocEntryRow>(sql, [
    { name: "project", type: mssqlTypes.NVarChar(50), value: query },
  ]);
  return rows.map((r) => Number(r.DocEntry));
}

async function fetchDocumentsByEntries(
  stage: StageConfig,
  docEntries: number[],
  seedKeys: Set<string>
): Promise<TracedDocumentNode[]> {
  if (docEntries.length === 0) return [];

  const { placeholders, params } = buildIntInClause("entry", docEntries);
  if (!placeholders) return [];

  const isPr = stage.docType === "PR";
  const isApInvoice = stage.docType === "AP_INVOICE";

  const headerSql = `
    SELECT
      H.DocEntry,
      H.DocNum,
      H.Series,
      CAST(N.SeriesName AS NVARCHAR(50)) AS SeriesName,
      H.DocStatus,
      H.CANCELED,
      H.DocDate,
      H.DocDueDate,
      H.CardCode,
      H.CardName,
      CAST(H.NumAtCard AS NVARCHAR(100)) AS NumAtCard,
      H.Project,
      H.UserSign,
      U.U_NAME AS CreatorName,
      H.OwnerCode,
      NULLIF(LTRIM(RTRIM(ISNULL(E.firstName, '') + ' ' + ISNULL(E.lastName, ''))), '') AS OwnerName,
      ${isPr ? "CAST(H.ReqName AS NVARCHAR(155)) AS ReqName, H.ReqDate, CAST(D.Name AS NVARCHAR(100)) AS DepartmentName," : ""}
      ${isApInvoice ? "CAST(H.PaidToDate AS FLOAT) AS PaidToDate," : ""}
      H.DocCur,
      CAST(H.DocTotal AS FLOAT) AS DocTotal,
      CAST(H.Comments AS NVARCHAR(500)) AS Comments
    FROM dbo.${stage.headerTable} H WITH (NOLOCK)
    LEFT JOIN dbo.NNM1 N WITH (NOLOCK) ON H.Series = N.Series
    LEFT JOIN dbo.OUSR U WITH (NOLOCK) ON H.UserSign = U.USERID
    LEFT JOIN dbo.OHEM E WITH (NOLOCK) ON H.OwnerCode = E.empID
    ${isPr ? "LEFT JOIN dbo.OUDP D WITH (NOLOCK) ON H.Department = D.Code" : ""}
    WHERE H.DocEntry IN (${placeholders})
    ORDER BY H.DocDate ASC, H.DocNum ASC
  `;

  const lineSql = `
    SELECT
      L.DocEntry,
      L.LineNum,
      L.VisOrder,
      L.ItemCode,
      CAST(L.Dscription AS NVARCHAR(255)) AS Dscription,
      CAST(L.Quantity AS FLOAT) AS Quantity,
      CAST(L.OpenQty AS FLOAT) AS OpenQty,
      CAST(L.Price AS FLOAT) AS Price,
      L.Currency,
      CAST(L.LineTotal AS FLOAT) AS LineTotal,
      L.WhsCode,
      L.Project,
      L.LineStatus,
      CAST(L.BaseRef AS NVARCHAR(50)) AS BaseRef,
      L.BaseType,
      L.BaseEntry,
      L.BaseLine,
      L.TargetType,
      L.TrgetEntry
    FROM dbo.${stage.lineTable} L WITH (NOLOCK)
    WHERE L.DocEntry IN (${placeholders})
    ORDER BY L.DocEntry ASC, L.VisOrder ASC, L.LineNum ASC
  `;

  const [headers, lineRows] = await Promise.all([
    executeSapReadOnlyQuery<HeaderRow>(headerSql, params),
    executeSapReadOnlyQuery<LineRow>(lineSql, params),
  ]);

  const linesByDocEntry = new Map<number, SapDocumentLine[]>();
  for (const row of lineRows) {
    const docEntry = Number(row.DocEntry);
    const list = linesByDocEntry.get(docEntry) ?? [];
    const baseType =
      row.BaseType !== null && Number(row.BaseType) > 0
        ? Number(row.BaseType)
        : null;
    const baseEntry =
      baseType !== null && row.BaseEntry !== null && Number(row.BaseEntry) > 0
        ? Number(row.BaseEntry)
        : null;
    const baseLine =
      baseType !== null && row.BaseLine !== null && Number(row.BaseLine) >= 0
        ? Number(row.BaseLine)
        : null;
    const targetType =
      row.TargetType !== null && Number(row.TargetType) > 0
        ? Number(row.TargetType)
        : null;
    const trgetEntry =
      targetType !== null &&
      row.TrgetEntry !== null &&
      Number(row.TrgetEntry) > 0
        ? Number(row.TrgetEntry)
        : null;

    list.push({
      lineNum: Number(row.LineNum),
      visOrder: Number(row.VisOrder),
      itemCode: row.ItemCode ?? null,
      dscription: row.Dscription ?? "-",
      quantity: Number(row.Quantity ?? 0),
      openQty: Number(row.OpenQty ?? 0),
      price: Number(row.Price ?? 0),
      currency: row.Currency ?? null,
      lineTotal: Number(row.LineTotal ?? 0),
      whsCode: row.WhsCode ?? null,
      project: row.Project ?? null,
      lineStatus: (row.LineStatus ?? "O").toUpperCase() === "C" ? "C" : "O",
      baseRef: row.BaseRef?.trim() ? row.BaseRef.trim() : null,
      baseType,
      baseEntry,
      baseLine,
      targetType,
      trgetEntry,
    });
    linesByDocEntry.set(docEntry, list);
  }

  return headers.map((h) => {
    const docEntry = Number(h.DocEntry);
    const statusInfo = resolveDocumentStatus(h.DocStatus, h.CANCELED);
    const key = makeDocKey(stage.objType, docEntry);

    return {
      key,
      docType: stage.docType,
      stageLabel: stage.label,
      tableName: stage.headerTable,
      objType: stage.objType,
      docEntry,
      docNum: Number(h.DocNum),
      series: h.Series !== null ? Number(h.Series) : null,
      seriesName: h.SeriesName?.trim() ? h.SeriesName.trim() : null,
      rawDocStatus: (h.DocStatus ?? "O").toUpperCase(),
      rawCanceled: (h.CANCELED ?? "N").toUpperCase(),
      status: statusInfo.status,
      statusLabel: statusInfo.label,
      docDate: formatDateIso(h.DocDate) ?? new Date(0).toISOString(),
      docDueDate: formatDateIso(h.DocDueDate),
      cardCode: h.CardCode ?? null,
      cardName: h.CardName ?? null,
      numAtCard: h.NumAtCard?.trim() ? h.NumAtCard.trim() : null,
      project: h.Project ?? null,
      userSign: h.UserSign !== null ? Number(h.UserSign) : null,
      creatorName: h.CreatorName ?? null,
      ownerCode: h.OwnerCode !== null ? Number(h.OwnerCode) : null,
      ownerName: h.OwnerName ?? null,
      reqName: h.ReqName?.trim() ? h.ReqName.trim() : null,
      reqDate: formatDateIso(h.ReqDate ?? null),
      departmentName: h.DepartmentName?.trim()
        ? h.DepartmentName.trim()
        : null,
      docCur: h.DocCur ?? "IDR",
      docTotal: Number(h.DocTotal ?? 0),
      paidToDate:
        h.PaidToDate !== undefined && h.PaidToDate !== null
          ? Number(h.PaidToDate)
          : null,
      comments: h.Comments ?? null,
      isSeedMatch: seedKeys.has(key),
      lines: linesByDocEntry.get(docEntry) ?? [],
    };
  });
}

async function fetchChildDocEntries(
  childStage: StageConfig,
  parentObjType: number,
  parentDocEntries: number[]
): Promise<number[]> {
  if (parentDocEntries.length === 0) return [];
  const { placeholders, params } = buildIntInClause("base", parentDocEntries);
  if (!placeholders) return [];

  const sql = `
    SELECT DISTINCT L.DocEntry
    FROM dbo.${childStage.lineTable} L WITH (NOLOCK)
    WHERE L.BaseType = @baseType
      AND L.BaseEntry IN (${placeholders})
  `;
  const rows = await executeSapReadOnlyQuery<DocEntryRow>(sql, [
    { name: "baseType", type: mssqlTypes.Int, value: parentObjType },
    ...params,
  ]);
  return rows.map((r) => Number(r.DocEntry));
}

export async function traceProcureToPayDocuments(
  rawParams: TracerSearchParams
): Promise<P2PTraceResult> {
  const query = rawParams.query.trim();
  const stage = STAGE_BY_TYPE.get(rawParams.docType);

  if (!stage) {
    throw new Error("Jenis dokumen tidak valid. Pilih PR, PO, GRPO, atau A/P Invoice.");
  }

  if (!query) {
    throw new Error(
      rawParams.mode === "docNum"
        ? "Masukkan Nomor Dokumen (DocNum) terlebih dahulu."
        : "Masukkan Kode Proyek (Project) terlebih dahulu."
    );
  }

  if (rawParams.mode === "docNum" && !/^\d+$/.test(query)) {
    throw new Error(
      "Nomor Dokumen (DocNum) harus berupa angka bulat positif, misalnya 100245."
    );
  }

  const normalizedSearch: TracerSearchParams = {
    mode: rawParams.mode,
    docType: rawParams.docType,
    query,
  };

  const seedEntries = await fetchSeedDocEntries(stage, rawParams.mode, query);

  if (seedEntries.length === 0) {
    const kriteria =
      rawParams.mode === "docNum"
        ? `Nomor Dokumen "${query}"`
        : `Kode Proyek "${query}"`;

    return {
      found: false,
      message: `Dokumen ${stage.label} dengan ${kriteria} tidak ditemukan di database SAP.`,
      search: normalizedSearch,
      stages: P2P_STAGES.map((s) => ({
        docType: s.docType,
        objType: s.objType,
        label: s.label,
        tableName: s.headerTable,
        documents: [],
      })),
      edges: [],
      totalDocuments: 0,
      truncated: false,
    };
  }

  const visited = new Map<string, TracedDocumentNode>();
  const seedKeys = new Set<string>(
    seedEntries.map((entry) => makeDocKey(stage.objType, entry))
  );

  // Queue grouped by objType for batched bidirectional traversal
  let frontierByObjType = new Map<number, Set<number>>([
    [stage.objType, new Set(seedEntries)],
  ]);

  let truncated = false;

  for (let depth = 0; depth < 5 && frontierByObjType.size > 0; depth++) {
    const newlyLoadedNodes: TracedDocumentNode[] = [];

    for (const [objType, entriesSet] of frontierByObjType.entries()) {
      const currentStage = STAGE_BY_OBJ_TYPE.get(objType);
      if (!currentStage) continue;

      const pendingEntries = Array.from(entriesSet).filter(
        (entry) => !visited.has(makeDocKey(objType, entry))
      );
      if (pendingEntries.length === 0) continue;

      const remainingCapacity = MAX_DOCUMENTS - visited.size;
      if (remainingCapacity <= 0) {
        truncated = true;
        break;
      }

      const slice = pendingEntries.slice(0, remainingCapacity);
      if (pendingEntries.length > remainingCapacity) {
        truncated = true;
      }

      const nodes = await fetchDocumentsByEntries(currentStage, slice, seedKeys);
      for (const node of nodes) {
        visited.set(node.key, node);
        newlyLoadedNodes.push(node);
      }
    }

    if (newlyLoadedNodes.length === 0 || visited.size >= MAX_DOCUMENTS) {
      break;
    }

    const nextFrontier = new Map<number, Set<number>>();
    const enqueue = (objType: number, docEntry: number) => {
      if (!STAGE_BY_OBJ_TYPE.has(objType)) return;
      if (visited.has(makeDocKey(objType, docEntry))) return;
      const set = nextFrontier.get(objType) ?? new Set<number>();
      set.add(docEntry);
      nextFrontier.set(objType, set);
    };

    // 1. Upstream: follow BaseType + BaseEntry from lines
    for (const node of newlyLoadedNodes) {
      for (const line of node.lines) {
        if (line.baseType !== null && line.baseEntry !== null) {
          enqueue(line.baseType, line.baseEntry);
        }
      }
    }

    // 2. Downstream: find child documents referencing newly loaded nodes
    const newlyLoadedByObjType = new Map<number, number[]>();
    for (const node of newlyLoadedNodes) {
      const list = newlyLoadedByObjType.get(node.objType) ?? [];
      list.push(node.docEntry);
      newlyLoadedByObjType.set(node.objType, list);
    }

    for (const [parentObjType, parentEntries] of newlyLoadedByObjType.entries()) {
      const parentStageIndex = P2P_STAGES.findIndex(
        (s) => s.objType === parentObjType
      );
      if (parentStageIndex === -1) continue;

      // Check all subsequent P2P stages (supports PR->PO, PO->GRPO, PO->AP_INVOICE, GRPO->AP_INVOICE)
      const candidateChildren = P2P_STAGES.slice(parentStageIndex + 1);
      const childResults = await Promise.all(
        candidateChildren.map(async (childStage) => ({
          childObjType: childStage.objType,
          entries: await fetchChildDocEntries(
            childStage,
            parentObjType,
            parentEntries
          ),
        }))
      );

      for (const res of childResults) {
        for (const childEntry of res.entries) {
          enqueue(res.childObjType, childEntry);
        }
      }
    }

    frontierByObjType = nextFrontier;
  }

  // Build deduplicated link edges between traced documents
  const edgeKeys = new Set<string>();
  const edges: P2PLinkEdge[] = [];

  for (const node of visited.values()) {
    for (const line of node.lines) {
      if (line.baseType === null || line.baseEntry === null) continue;
      const parentKey = makeDocKey(line.baseType, line.baseEntry);
      if (!visited.has(parentKey)) continue;
      const edgeId = `${parentKey}->${node.key}`;
      if (!edgeKeys.has(edgeId)) {
        edgeKeys.add(edgeId);
        edges.push({ fromKey: parentKey, toKey: node.key });
      }
    }
  }

  const stages: P2PStageBucket[] = P2P_STAGES.map((stageCfg) => {
    const docs = Array.from(visited.values())
      .filter((n) => n.docType === stageCfg.docType)
      .sort((a, b) => a.docDate.localeCompare(b.docDate) || a.docNum - b.docNum);

    return {
      docType: stageCfg.docType,
      objType: stageCfg.objType,
      label: stageCfg.label,
      tableName: stageCfg.headerTable,
      documents: docs,
    };
  });

  const totalDocuments = visited.size;

  return {
    found: true,
    message: truncated
      ? `Ditemukan ${totalDocuments} dokumen terkait (ditampilkan maksimal ${MAX_DOCUMENTS} dokumen).`
      : `Berhasil melacak ${totalDocuments} dokumen terkait dalam alur Procure-to-Pay.`,
    search: normalizedSearch,
    stages,
    edges,
    totalDocuments,
    truncated,
  };
}
