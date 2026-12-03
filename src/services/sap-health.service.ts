import { getSapSessionFromCookies } from "@/lib/auth/sap-session";
import { executeSapReadOnlyQuery } from "@/lib/db/sap-client";
import type { SapConnectionConfig } from "@/types/sap-connection";
import type { SapHealthReport } from "@/types/sap-health";

interface HealthQueryRow extends Record<string, unknown> {
  serverName: string | null;
  currentDatabase: string | null;
  serverVersion: string | null;
  updateability: string | null;
  canInsert: number | null;
  canUpdate: number | null;
  canDelete: number | null;
}

const HEALTH_CHECK_SQL = `
SELECT
  CAST(@@SERVERNAME AS NVARCHAR(128)) AS serverName,
  CAST(DB_NAME() AS NVARCHAR(128)) AS currentDatabase,
  CAST(@@VERSION AS NVARCHAR(512)) AS serverVersion,
  CAST(DATABASEPROPERTYEX(DB_NAME(), 'Updateability') AS NVARCHAR(32)) AS updateability,
  CAST(HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'INSERT') AS INT) AS canInsert,
  CAST(HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'UPDATE') AS INT) AS canUpdate,
  CAST(HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'DELETE') AS INT) AS canDelete
`;

export async function checkSapDatabaseHealth(
  explicitConfig?: SapConnectionConfig
): Promise<SapHealthReport> {
  const checkedAt = new Date().toISOString();
  const config = explicitConfig ?? (await getSapSessionFromCookies());

  if (!config) {
    return {
      status: "unconfigured",
      message:
        "Belum terhubung ke SQL Server SAP. Silakan masukkan kredensial melalui form Koneksi Database SAP.",
      checkedAt,
      target: {},
    };
  }

  const startedAt = performance.now();

  try {
    const rows = await executeSapReadOnlyQuery<HealthQueryRow>(
      HEALTH_CHECK_SQL,
      [],
      config
    );
    const latencyMs = Math.round(performance.now() - startedAt);
    const row = rows[0];

    const hasWritePermissions = Boolean(
      (row?.canInsert ?? 0) === 1 ||
        (row?.canUpdate ?? 0) === 1 ||
        (row?.canDelete ?? 0) === 1
    );

    const versionLine = (row?.serverVersion ?? "SQL Server")
      .split("\n")[0]
      .trim();

    return {
      status: "connected",
      message: hasWritePermissions
        ? "Terhubung (Peringatan: user SQL memiliki izin tulis; disarankan memakai user khusus db_datareader)."
        : "Terhubung dalam mode Read-Only ketat.",
      checkedAt,
      target: {
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.username,
      },
      serverInfo: {
        serverName: row?.serverName ?? config.host,
        currentDatabase: row?.currentDatabase ?? config.database,
        serverVersion: versionLine,
        updateability: row?.updateability ?? "UNKNOWN",
        hasWritePermissions,
        latencyMs,
      },
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal terhubung ke SQL Server SAP.";

    return {
      status: "error",
      message,
      checkedAt,
      target: {
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.username,
      },
    };
  }
}
