export type StoredProcedureCategory = "core" | "custom";

export interface DetectedSapReference {
  token: string;
  label: string;
  module: string;
}

export interface ObjectTypeBlock {
  id: string;
  objType: string;
  label: string;
  module: string;
  lineNumber: number;
  preview: string;
}

export interface StoredProcedureRule {
  objectId: number;
  schemaName: string;
  name: string;
  fullName: string;
  category: StoredProcedureCategory;
  coreRole: string | null;
  modifyDate: string;
  definition: string | null;
  definitionRestricted: boolean;
  detectedTables: string[];
  detectedObjects: DetectedSapReference[];
  detectedModules: string[];
  objectTypeBlocks: ObjectTypeBlock[];
  matchedInCode: boolean;
  manualNote: string | null;
}

export interface ViewRule {
  objectId: number;
  schemaName: string;
  name: string;
  fullName: string;
  modifyDate: string;
  definition: string | null;
  definitionRestricted: boolean;
  detectedTables: string[];
  detectedModules: string[];
  matchedInCode: boolean;
}

export interface FormattedSearchRule {
  indexId: number;
  formId: string;
  formLabel: string;
  itemId: string;
  colId: string | null;
  fieldId: string | null;
  refreshMode: string;
  queryId: number | null;
  queryName: string;
  categoryName: string | null;
  sqlQuery: string | null;
  detectedTables: string[];
  detectedModules: string[];
  matchedInCode: boolean;
}

export interface SapRulesExploreResponse {
  searchQuery: string;
  procedures: StoredProcedureRule[];
  views: ViewRule[];
  formattedSearches: FormattedSearchRule[];
  warnings: string[];
}
