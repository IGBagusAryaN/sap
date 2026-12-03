export type P2PDocumentType = "PR" | "PO" | "GRPO" | "AP_INVOICE";

export type TracerSearchMode = "docNum" | "project";

export type SapDocumentStatus = "open" | "closed" | "canceled";

export interface TracerSearchParams {
  mode: TracerSearchMode;
  docType: P2PDocumentType;
  query: string;
}

export interface SapDocumentLine {
  lineNum: number;
  visOrder: number;
  itemCode: string | null;
  dscription: string;
  quantity: number;
  openQty: number;
  price: number;
  currency: string | null;
  lineTotal: number;
  whsCode: string | null;
  project: string | null;
  lineStatus: "O" | "C";
  baseRef: string | null;
  baseType: number | null;
  baseEntry: number | null;
  baseLine: number | null;
  targetType: number | null;
  trgetEntry: number | null;
}

export interface TracedDocumentNode {
  key: string; // `${objType}:${docEntry}`
  docType: P2PDocumentType;
  stageLabel: string;
  tableName: string;
  objType: number;
  docEntry: number;
  docNum: number;
  series: number | null;
  seriesName: string | null;
  rawDocStatus: string;
  rawCanceled: string;
  status: SapDocumentStatus;
  statusLabel: string;
  docDate: string;
  docDueDate: string | null;
  cardCode: string | null;
  cardName: string | null;
  numAtCard: string | null;
  project: string | null;
  userSign: number | null;
  creatorName: string | null;
  ownerCode: number | null;
  ownerName: string | null;
  reqName: string | null;
  reqDate: string | null;
  departmentName: string | null;
  docCur: string;
  docTotal: number;
  paidToDate: number | null;
  comments: string | null;
  isSeedMatch: boolean;
  lines: SapDocumentLine[];
}

export interface P2PLinkEdge {
  fromKey: string;
  toKey: string;
}

export interface P2PStageBucket {
  docType: P2PDocumentType;
  objType: number;
  label: string;
  tableName: string;
  documents: TracedDocumentNode[];
}

export interface P2PTraceResult {
  found: boolean;
  message: string;
  search: TracerSearchParams;
  stages: P2PStageBucket[];
  edges: P2PLinkEdge[];
  totalDocuments: number;
  truncated: boolean;
}
