import type {
  DetectedSapReference,
  ObjectTypeBlock,
} from "@/types/sap-rules";

interface TableInfo {
  label: string;
  module: string;
}

const SAP_TABLE_MAP: Record<string, TableInfo> = {
  // Pembelian (P2P)
  OPRQ: { label: "Purchase Request", module: "Pembelian" },
  PRQ1: { label: "Purchase Request Lines", module: "Pembelian" },
  OPOR: { label: "Purchase Order", module: "Pembelian" },
  POR1: { label: "Purchase Order Lines", module: "Pembelian" },
  OPDN: { label: "Goods Receipt PO", module: "Pembelian" },
  PDN1: { label: "Goods Receipt PO Lines", module: "Pembelian" },
  ORPD: { label: "Goods Return", module: "Pembelian" },
  OPCH: { label: "A/P Invoice", module: "Pembelian" },
  PCH1: { label: "A/P Invoice Lines", module: "Pembelian" },
  ORPC: { label: "A/P Credit Memo", module: "Pembelian" },
  OVPM: { label: "Outgoing Payment", module: "Finance" },
  VPM2: { label: "Outgoing Payment Invoices", module: "Finance" },

  // Penjualan (O2C)
  OQUT: { label: "Sales Quotation", module: "Penjualan" },
  QUT1: { label: "Sales Quotation Lines", module: "Penjualan" },
  ORDR: { label: "Sales Order", module: "Penjualan" },
  RDR1: { label: "Sales Order Lines", module: "Penjualan" },
  ODLN: { label: "Delivery", module: "Penjualan" },
  DLN1: { label: "Delivery Lines", module: "Penjualan" },
  ORDN: { label: "Sales Return", module: "Penjualan" },
  OINV: { label: "A/R Invoice", module: "Penjualan" },
  INV1: { label: "A/R Invoice Lines", module: "Penjualan" },
  ORIN: { label: "A/R Credit Memo", module: "Penjualan" },
  ORCT: { label: "Incoming Payment", module: "Finance" },
  RCT2: { label: "Incoming Payment Invoices", module: "Finance" },

  // Gudang & Produksi
  OITM: { label: "Master Item", module: "Inventory" },
  OITW: { label: "Item Warehouse", module: "Inventory" },
  OITB: { label: "Item Group", module: "Inventory" },
  OWHS: { label: "Warehouse", module: "Inventory" },
  OIGE: { label: "Goods Issue", module: "Inventory / Produksi" },
  IGE1: { label: "Goods Issue Lines", module: "Inventory / Produksi" },
  OIGN: { label: "Goods Receipt", module: "Inventory / Produksi" },
  IGN1: { label: "Goods Receipt Lines", module: "Inventory / Produksi" },
  OWTR: { label: "Inventory Transfer", module: "Inventory" },
  WTR1: { label: "Inventory Transfer Lines", module: "Inventory" },
  OWTQ: { label: "Inventory Transfer Request", module: "Inventory" },
  OITT: { label: "Bill of Materials", module: "Produksi" },
  ITT1: { label: "BOM Components", module: "Produksi" },
  OWOR: { label: "Production Order", module: "Produksi" },
  WOR1: { label: "Production Order Lines", module: "Produksi" },

  // Master Data, Finance & Approval
  OCRD: { label: "Business Partner", module: "Master Data" },
  OCRG: { label: "BP Group", module: "Master Data" },
  OPRJ: { label: "Project", module: "Master Data" },
  OUSR: { label: "Users", module: "Administrasi" },
  OUDP: { label: "Departments", module: "Administrasi" },
  OBPL: { label: "Branches", module: "Administrasi" },
  OADM: { label: "Company Details", module: "Administrasi" },
  OHEM: { label: "Employees", module: "HR / Administrasi" },
  OJDT: { label: "Journal Entry", module: "Finance" },
  JDT1: { label: "Journal Entry Lines", module: "Finance" },
  OACT: { label: "Chart of Accounts", module: "Finance" },
  OWTM: { label: "Approval Templates", module: "Approval" },
  OWDD: { label: "Approval Requests", module: "Approval" },
  WDD1: { label: "Approval Status", module: "Approval" },
  ODRF: { label: "Document Drafts", module: "Dokumen Draft" },
  DRF1: { label: "Document Draft Lines", module: "Dokumen Draft" },
};

const SAP_OBJECT_TYPE_MAP: Record<string, TableInfo> = {
  "2": { label: "Business Partner (OCRD)", module: "Master Data" },
  "4": { label: "Master Item (OITM)", module: "Inventory" },
  "13": { label: "A/R Invoice (OINV)", module: "Penjualan" },
  "14": { label: "A/R Credit Memo (ORIN)", module: "Penjualan" },
  "15": { label: "Delivery (ODLN)", module: "Penjualan" },
  "16": { label: "Sales Return (ORDN)", module: "Penjualan" },
  "17": { label: "Sales Order (ORDR)", module: "Penjualan" },
  "18": { label: "A/P Invoice (OPCH)", module: "Pembelian" },
  "19": { label: "A/P Credit Memo (ORPC)", module: "Pembelian" },
  "20": { label: "GRPO (OPDN)", module: "Pembelian" },
  "21": { label: "Goods Return (ORPD)", module: "Pembelian" },
  "22": { label: "Purchase Order (OPOR)", module: "Pembelian" },
  "23": { label: "Sales Quotation (OQUT)", module: "Penjualan" },
  "24": { label: "Incoming Payment (ORCT)", module: "Finance" },
  "30": { label: "Journal Entry (OJDT)", module: "Finance" },
  "46": { label: "Outgoing Payment (OVPM)", module: "Finance" },
  "59": { label: "Goods Receipt / Production (OIGN)", module: "Inventory / Produksi" },
  "60": { label: "Goods Issue / Production (OIGE)", module: "Inventory / Produksi" },
  "66": { label: "Bill of Materials (OITT)", module: "Produksi" },
  "67": { label: "Inventory Transfer (OWTR)", module: "Inventory" },
  "112": { label: "Document Drafts (ODRF)", module: "Dokumen Draft" },
  "202": { label: "Production Order (OWOR)", module: "Produksi" },
  "1470000113": { label: "Purchase Request (OPRQ)", module: "Pembelian" },
  "1250000001": { label: "Inventory Transfer Req (OWTQ)", module: "Inventory" },
};

const SAP_FORM_ID_MAP: Record<string, string> = {
  "133": "A/R Invoice",
  "134": "Business Partner Master",
  "139": "Sales Order",
  "140": "Delivery",
  "141": "A/P Invoice",
  "142": "Purchase Order",
  "143": "Goods Receipt PO",
  "149": "Sales Quotation",
  "150": "Item Master Data",
  "170": "Incoming Payment",
  "179": "A/R Credit Memo",
  "180": "Sales Return",
  "181": "A/P Credit Memo",
  "182": "Goods Return",
  "392": "Journal Entry",
  "426": "Outgoing Payment",
  "720": "Goods Issue",
  "721": "Goods Receipt",
  "940": "Inventory Transfer",
  "65211": "Production Order",
  "65214": "Receipt from Production",
  "65213": "Issue for Production",
  "1470000200": "Purchase Request",
};

const SAP_FORM_MODULE_MAP: Record<string, string> = {
  "133": "Penjualan",
  "139": "Penjualan",
  "140": "Penjualan",
  "149": "Penjualan",
  "179": "Penjualan",
  "180": "Penjualan",
  "141": "Pembelian",
  "142": "Pembelian",
  "143": "Pembelian",
  "181": "Pembelian",
  "182": "Pembelian",
  "1470000200": "Pembelian",
  "170": "Finance",
  "392": "Finance",
  "426": "Finance",
  "150": "Inventory",
  "720": "Inventory / Produksi",
  "721": "Inventory / Produksi",
  "940": "Inventory",
  "65211": "Produksi",
  "65213": "Inventory / Produksi",
  "65214": "Inventory / Produksi",
};

const KNOWN_TABLE_REGEX = new RegExp(
  `\\b(${Object.keys(SAP_TABLE_MAP).join("|")})\\b`,
  "gi"
);

function stripSqlComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--.*$/gm, " ");
}

export function resolveSapFormLabel(formId: string): string {
  return SAP_FORM_ID_MAP[formId.trim()] ?? `Form ${formId}`;
}

export function resolveSapFormModule(formId: string): string | null {
  return SAP_FORM_MODULE_MAP[formId.trim()] ?? null;
}

/**
 * Mem-parse blok validasi `@object_type` per baris secara aman (hanya baca teks SQL).
 */
export function analyzeObjectTypeBlocks(
  sql: string | null
): ObjectTypeBlock[] {
  if (!sql) return [];

  const lines = sql.replace(/\r\n/g, "\n").split("\n");
  const blocks: ObjectTypeBlock[] = [];
  const seen = new Set<string>();
  let inBlockComment = false;

  for (let idx = 0; idx < lines.length; idx++) {
    let line = lines[idx];

    if (inBlockComment) {
      const endIdx = line.indexOf("*/");
      if (endIdx === -1) continue;
      line = line.slice(endIdx + 2);
      inBlockComment = false;
    }

    // Hilangkan komentar blok /* ... */ pada baris ini
    while (true) {
      const startIdx = line.indexOf("/*");
      if (startIdx === -1) break;
      const endIdx = line.indexOf("*/", startIdx + 2);
      if (endIdx === -1) {
        line = line.slice(0, startIdx);
        inBlockComment = true;
        break;
      }
      line = line.slice(0, startIdx) + " " + line.slice(endIdx + 2);
    }

    // Hilangkan komentar single-line --
    const singleCommentIdx = line.indexOf("--");
    if (singleCommentIdx !== -1) {
      line = line.slice(0, singleCommentIdx);
    }

    if (!/@object_type\b/i.test(line)) continue;

    const lineNumber = idx + 1;
    const foundObjIds: string[] = [];

    const assignRegex = /@object_type\s*(?:=|<>|!=)\s*N?'(\d+)'/gi;
    let match: RegExpExecArray | null;
    while ((match = assignRegex.exec(line)) !== null) {
      foundObjIds.push(match[1]);
    }

    const inRegex = /@object_type\s+(?:NOT\s+)?IN\s*\(([^)]+)\)/gi;
    while ((match = inRegex.exec(line)) !== null) {
      const ids = match[1].match(/N?'(\d+)'/gi) ?? [];
      for (const quoted of ids) {
        const cleanId = quoted.replace(/^N?'|'/gi, "");
        if (cleanId) foundObjIds.push(cleanId);
      }
    }

    for (const objId of foundObjIds) {
      const dedupeKey = `${objId}:${lineNumber}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const info = SAP_OBJECT_TYPE_MAP[objId];
      blocks.push({
        id: dedupeKey,
        objType: objId,
        label: info ? info.label : `ObjType ${objId}`,
        module: info ? info.module : "Lainnya",
        lineNumber,
        preview: line.trim(),
      });
    }
  }

  return blocks;
}

export function analyzeSqlDefinition(sql: string | null): {
  detectedTables: string[];
  detectedObjects: DetectedSapReference[];
  detectedModules: string[];
} {
  if (!sql) {
    return {
      detectedTables: [],
      detectedObjects: [],
      detectedModules: [],
    };
  }

  const code = stripSqlComments(sql);
  const tablesSet = new Set<string>();
  const modulesSet = new Set<string>();
  const objectsMap = new Map<string, DetectedSapReference>();

  // 1. Deteksi nama tabel SAP standar
  const tableMatches = code.match(KNOWN_TABLE_REGEX) ?? [];
  for (const rawMatch of tableMatches) {
    const upper = rawMatch.toUpperCase();
    const info = SAP_TABLE_MAP[upper];
    if (info) {
      tablesSet.add(upper);
      modulesSet.add(info.module);
    }
  }

  // 2. Deteksi @object_type = '22' atau @object_type IN ('22', '20')
  const objAssignRegex = /@object_type\s*(?:=|<>|!=)\s*N?'(\d+)'/gi;
  let match: RegExpExecArray | null;
  while ((match = objAssignRegex.exec(code)) !== null) {
    const objId = match[1];
    const info = SAP_OBJECT_TYPE_MAP[objId];
    const key = `@object_type='${objId}'`;
    if (info) {
      modulesSet.add(info.module);
      objectsMap.set(key, {
        token: key,
        label: info.label,
        module: info.module,
      });
    } else {
      objectsMap.set(key, {
        token: key,
        label: `ObjType ${objId}`,
        module: "Lainnya",
      });
    }
  }

  const objInRegex = /@object_type\s+(?:NOT\s+)?IN\s*\(([^)]+)\)/gi;
  while ((match = objInRegex.exec(code)) !== null) {
    const inner = match[1];
    const ids = inner.match(/N?'(\d+)'/gi) ?? [];
    for (const quoted of ids) {
      const objId = quoted.replace(/^N?'|'/gi, "");
      const info = SAP_OBJECT_TYPE_MAP[objId];
      const key = `@object_type='${objId}'`;
      if (info) {
        modulesSet.add(info.module);
        objectsMap.set(key, {
          token: key,
          label: info.label,
          module: info.module,
        });
      }
    }
  }

  return {
    detectedTables: Array.from(tablesSet).sort(),
    detectedObjects: Array.from(objectsMap.values()),
    detectedModules: Array.from(modulesSet).sort(),
  };
}
