export type OverviewMetricKey = "companies" | "warehouses" | "users";

export interface ServerDatabaseInfo {
  name: string;
  state: string;
  isActive: boolean;
}

export interface OverviewMetricCard {
  key: OverviewMetricKey;
  label: string;
  tableName: string;
  total: number;
  primaryDetail: string;
  available: boolean;
  warning?: string;
}

export interface SapOverviewResponse {
  serverName: string;
  activeDatabase: string;
  databases: ServerDatabaseInfo[];
  databasesRestricted: boolean;
  metrics: OverviewMetricCard[];
}

export interface DrilldownColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  mono?: boolean;
  isStatus?: boolean;
}

export type DrilldownRowValue = string | number | boolean | null;

export interface DrilldownResponse {
  metric: OverviewMetricKey;
  title: string;
  tableName: string;
  totalMatched: number;
  truncated: boolean;
  columns: DrilldownColumn[];
  rows: Array<Record<string, DrilldownRowValue>>;
}
