import crypto from "node:crypto";
import sql, {
  type config as MssqlConfig,
  type ConnectionPool,
  type ISqlType,
} from "mssql";
import { getSapSessionFromCookies } from "@/lib/auth/sap-session";
import type { SapConnectionConfig } from "@/types/sap-connection";

export interface SapQueryParam {
  name: string;
  type: (() => ISqlType) | ISqlType;
  value: unknown;
}

export class SapNotConnectedError extends Error {
  readonly code = "NOT_CONNECTED";
  readonly status = 401;

  constructor(
    message = "Belum terhubung ke SQL Server SAP. Silakan hubungkan sesi database terlebih dahulu."
  ) {
    super(message);
    this.name = "SapNotConnectedError";
  }
}

const FORBIDDEN_SQL_PATTERN =
  /\b(INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|CREATE|TRUNCATE|EXEC|EXECUTE|GRANT|REVOKE|DENY|BACKUP|RESTORE|DBCC|SHUTDOWN|RECONFIGURE|OPENROWSET|OPENDATASOURCE|BULK)\b/i;

const FORBIDDEN_SELECT_INTO_PATTERN = /\bSELECT\b[\s\S]*\bINTO\b/i;

const MAX_CACHED_POOLS = 8;

declare global {
  var __sapPoolRegistry: Map<string, ConnectionPool> | undefined;
}

function getPoolRegistry(): Map<string, ConnectionPool> {
  if (!globalThis.__sapPoolRegistry) {
    globalThis.__sapPoolRegistry = new Map<string, ConnectionPool>();
  }
  return globalThis.__sapPoolRegistry;
}

/**
 * Hashes full connection config into an opaque key so passwords are never kept in map keys.
 */
export function buildSapPoolKey(config: SapConnectionConfig): string {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        config.host,
        config.port,
        config.database,
        config.username,
        config.password,
        config.encrypt,
        config.trustServerCertificate,
      ])
    )
    .digest("hex");
}

/**
 * Strips comments and quoted literals before validating that a query is strictly read-only.
 */
function stripSqlLiteralsAndComments(query: string): string {
  return query
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--.*$/gm, " ")
    .replace(/'(?:''|[^'])*'/g, " '' ")
    .trim();
}

export function assertReadOnlySql(query: string): void {
  const sanitized = stripSqlLiteralsAndComments(query);

  if (!sanitized) {
    throw new Error("Query SQL kosong ditolak oleh proteksi Read-Only.");
  }

  const withoutTrailingSemicolon = sanitized.replace(/;+\s*$/, "");
  if (withoutTrailingSemicolon.includes(";")) {
    throw new Error(
      "Multi-statement SQL batch dilarang pada konektor SAP Read-Only."
    );
  }

  if (!/^(SELECT|WITH)\b/i.test(withoutTrailingSemicolon)) {
    throw new Error(
      "Hanya query SELECT atau WITH (CTE) yang diizinkan terhadap database SAP."
    );
  }

  const forbiddenMatch = withoutTrailingSemicolon.match(FORBIDDEN_SQL_PATTERN);
  if (forbiddenMatch) {
    throw new Error(
      `Kata kunci SQL "${forbiddenMatch[0].toUpperCase()}" diblokir oleh proteksi Read-Only.`
    );
  }

  if (FORBIDDEN_SELECT_INTO_PATTERN.test(withoutTrailingSemicolon)) {
    throw new Error("Statement SELECT ... INTO diblokir oleh proteksi Read-Only.");
  }
}

export async function closeSapPoolForConfig(
  config: SapConnectionConfig
): Promise<void> {
  const registry = getPoolRegistry();
  const key = buildSapPoolKey(config);
  const pool = registry.get(key);
  if (!pool) return;

  registry.delete(key);
  try {
    await pool.close();
  } catch {
    // Abaikan error penutupan pool lama
  }
}

async function getOrCreatePool(
  config: SapConnectionConfig
): Promise<ConnectionPool> {
  const registry = getPoolRegistry();
  const key = buildSapPoolKey(config);
  const existing = registry.get(key);

  if (existing) {
    if (existing.connected) {
      return existing;
    }
    registry.delete(key);
    try {
      await existing.close();
    } catch {
      // Abaikan cleanup error
    }
  }

  // Batasi jumlah pool aktif agar memori server tetap ringan
  if (registry.size >= MAX_CACHED_POOLS) {
    const oldestKey = registry.keys().next().value;
    if (oldestKey) {
      const oldestPool = registry.get(oldestKey);
      registry.delete(oldestKey);
      if (oldestPool) {
        try {
          await oldestPool.close();
        } catch {
          // Abaikan error cleanup
        }
      }
    }
  }

  const mssqlConfig: MssqlConfig = {
    server: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    connectionTimeout: 8000,
    requestTimeout: 15000,
    pool: {
      max: 5,
      min: 0,
      idleTimeoutMillis: 30000,
    },
    options: {
      encrypt: config.encrypt,
      trustServerCertificate: config.trustServerCertificate,
      readOnlyIntent: true,
      enableArithAbort: true,
      appName: "SAP-Admin-Companion-ReadOnly",
    },
  };

  const pool = new sql.ConnectionPool(mssqlConfig);

  try {
    await pool.connect();
    registry.set(key, pool);
    return pool;
  } catch (error) {
    try {
      await pool.close();
    } catch {
      // Abaikan cleanup error setelah gagal connect
    }
    throw error;
  }
}

export async function getActiveSessionConfig(): Promise<SapConnectionConfig> {
  const session = await getSapSessionFromCookies();
  if (!session) {
    throw new SapNotConnectedError();
  }
  return session;
}

export async function executeSapReadOnlyQuery<T extends Record<string, unknown>>(
  query: string,
  params: SapQueryParam[] = [],
  explicitConfig?: SapConnectionConfig
): Promise<T[]> {
  assertReadOnlySql(query);

  const config = explicitConfig ?? (await getActiveSessionConfig());
  const pool = await getOrCreatePool(config);
  const request = pool.request();

  for (const param of params) {
    request.input(param.name, param.type, param.value);
  }

  const result = await request.query<T>(query);
  return result.recordset ?? [];
}

export { sql as mssqlTypes };
