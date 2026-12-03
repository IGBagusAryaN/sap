export interface SapConnectionConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
}

export interface SapSessionPublicInfo {
  host: string;
  port: number;
  database: string;
  username: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
}

export interface SapConnectionStatusResponse {
  connected: boolean;
  session: SapSessionPublicInfo | null;
  serverInfo?: {
    serverName: string;
    currentDatabase: string;
    hasWritePermissions: boolean;
    latencyMs: number;
  };
}
