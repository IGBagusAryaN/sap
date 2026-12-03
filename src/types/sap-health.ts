export type SapConnectionState = "connected" | "unconfigured" | "error";

export interface SapServerInfo {
  serverName: string;
  currentDatabase: string;
  serverVersion: string;
  updateability: string;
  hasWritePermissions: boolean;
  latencyMs: number;
}

export interface SapHealthReport {
  status: SapConnectionState;
  message: string;
  checkedAt: string;
  target: {
    host?: string;
    port?: number;
    database?: string;
    user?: string;
  };
  missingEnvVars?: string[];
  serverInfo?: SapServerInfo;
}
