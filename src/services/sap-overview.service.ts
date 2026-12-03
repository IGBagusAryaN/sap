import {
  executeSapReadOnlyQuery,
  getActiveSessionConfig,
  mssqlTypes,
  SapNotConnectedError,
  type SapQueryParam,
} from "@/lib/db/sap-client";
import type { SapConnectionConfig } from "@/types/sap-connection";
import type {
  DrilldownColumn,
  DrilldownResponse,
  DrilldownRowValue,
  OverviewMetricCard,
  OverviewMetricKey,
  SapOverviewResponse,
  ServerDatabaseInfo,
} from "@/types/sap-overview";

const DRILLDOWN_LIMIT = 200;

interface CompanyEntitySpec {
  code: string;
  name: string;
  keywords: string[];
  description: string;
}

const COMPANY_ENTITIES: readonly CompanyEntitySpec[] = [
  {
    code: "SMP",
    name: "SMP",
    keywords: ["smp"],
    description: "Entitas Perusahaan SMP",
  },
  {
    code: "SPS",
    name: "SPS",
    keywords: ["sps"],
    description: "Entitas Perusahaan SPS",
  },
  {
    code: "SDS",
    name: "SDS",
    keywords: ["sds"],
    description: "Entitas Perusahaan SDS",
  },
  {
    code: "EVEREST",
    name: "Everest",
    keywords: ["everest"],
    description: "Entitas Perusahaan Everest",
  },
  {
    code: "METAL_PART",
    name: "Metal Part",
    keywords: ["metal", "metalpart", "metal_part"],
    description: "Entitas Perusahaan Metal Part",
  },
] as const;

interface ServerContextRow extends Record<string, unknown> {
  activeDb: string | null;
  serverName: string | null;
}

interface SysDatabaseRow extends Record<string, unknown> {
  name: string;
  stateDesc: string;
}

interface ActiveTotalRow extends Record<string, unknown> {
  total: number;
  activeCount: number;
}

function asString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

async function safeQuery<T extends Record<string, unknown>>(
  sql: string,
  params: SapQueryParam[] = [],
  session?: SapConnectionConfig
): Promise<{ ok: true; rows: T[] } | { ok: false; error: string }> {
  try {
    const rows = await executeSapReadOnlyQuery<T>(sql, params, session);
    return { ok: true, rows };
  } catch (error) {
    if (error instanceof SapNotConnectedError) {
      throw error;
    }
    const msg =
      error instanceof Error
        ? error.message
        : "Akses ditolak atau tabel tidak tersedia.";
    return { ok: false, error: msg };
  }
}

export async function getSapSystemOverview(): Promise<SapOverviewResponse> {
  const session = await getActiveSessionConfig();

  const [contextRes, dbListRes, whsRes, usrRes] = await Promise.all([
    safeQuery<ServerContextRow>(
      `SELECT CAST(DB_NAME() AS NVARCHAR(128)) AS activeDb, CAST(@@SERVERNAME AS NVARCHAR(128)) AS serverName`,
      [],
      session
    ),
    safeQuery<SysDatabaseRow>(
      `SELECT CAST(name AS NVARCHAR(128)) AS name, CAST(state_desc AS NVARCHAR(60)) AS stateDesc
       FROM sys.databases WITH (NOLOCK)
       WHERE database_id > 4
       ORDER BY name ASC`,
      [],
      session
    ),
    safeQuery<ActiveTotalRow>(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN ISNULL(Inactive, 'N') = 'N' THEN 1 ELSE 0 END) AS activeCount FROM dbo.OWHS WITH (NOLOCK)`,
      [],
      session
    ),
    safeQuery<ActiveTotalRow>(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN ISNULL(Locked, 'N') = 'N' THEN 1 ELSE 0 END) AS activeCount FROM dbo.OUSR WITH (NOLOCK)`,
      [],
      session
    ),
  ]);

  if (!contextRes.ok && !whsRes.ok && !usrRes.ok) {
    throw new Error(contextRes.error);
  }

  const activeDatabase =
    (contextRes.ok ? contextRes.rows[0]?.activeDb : null) ?? session.database;
  const serverName =
    (contextRes.ok ? contextRes.rows[0]?.serverName : null) ?? session.host;

  let databases: ServerDatabaseInfo[] = [];
  let databasesRestricted = false;

  if (dbListRes.ok && dbListRes.rows.length > 0) {
    databases = dbListRes.rows.map((row) => ({
      name: row.name,
      state: row.stateDesc,
      isActive: row.name.toLowerCase() === activeDatabase.toLowerCase(),
    }));
    // Letakkan database aktif di urutan pertama agar langsung terlihat
    databases.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  } else {
    databasesRestricted = true;
    databases = [{ name: activeDatabase, state: "ONLINE", isActive: true }];
  }

  const metrics: OverviewMetricCard[] = [
    {
      key: "companies",
      label: "Perusahaan",
      tableName: "5 Entitas",
      total: COMPANY_ENTITIES.length,
      primaryDetail: "SMP · SPS · SDS · Everest · Metal Part",
      available: true,
    },
    (() => {
      if (!whsRes.ok) {
        return {
          key: "warehouses",
          label: "Gudang",
          tableName: "OWHS",
          total: 0,
          primaryDetail: "Akses tabel dibatasi",
          available: false,
          warning: whsRes.error,
        };
      }
      const total = Number(whsRes.rows[0]?.total ?? 0);
      const active = Number(whsRes.rows[0]?.activeCount ?? 0);
      const inactive = Math.max(0, total - active);
      return {
        key: "warehouses",
        label: "Gudang",
        tableName: "OWHS",
        total,
        primaryDetail: `${active.toLocaleString("id-ID")} Aktif · ${inactive.toLocaleString("id-ID")} Non-aktif`,
        available: true,
      };
    })(),
    (() => {
      if (!usrRes.ok) {
        return {
          key: "users",
          label: "User SAP",
          tableName: "OUSR",
          total: 0,
          primaryDetail: "Akses tabel dibatasi",
          available: false,
          warning: usrRes.error,
        };
      }
      const total = Number(usrRes.rows[0]?.total ?? 0);
      const active = Number(usrRes.rows[0]?.activeCount ?? 0);
      const locked = Math.max(0, total - active);
      return {
        key: "users",
        label: "User SAP",
        tableName: "OUSR",
        total,
        primaryDetail: `${active.toLocaleString("id-ID")} Aktif · ${locked.toLocaleString("id-ID")} Terkunci`,
        available: true,
      };
    })(),
  ];

  return {
    serverName,
    activeDatabase,
    databases,
    databasesRestricted,
    metrics,
  };
}

interface DrilldownDefinition {
  title: string;
  tableName: string;
  columns: DrilldownColumn[];
  buildQuery: (hasSearch: boolean) => string;
  mapRow: (row: Record<string, unknown>) => Record<string, DrilldownRowValue>;
}

const DRILLDOWN_DEFINITIONS: Record<
  Exclude<OverviewMetricKey, "companies">,
  DrilldownDefinition
> = {
  warehouses: {
    title: "Daftar Gudang (Warehouses)",
    tableName: "OWHS",
    columns: [
      { key: "code", label: "Kode Gudang", mono: true },
      { key: "name", label: "Nama Gudang" },
      { key: "status", label: "Status", isStatus: true },
      { key: "location", label: "Lokasi" },
    ],
    buildQuery: (hasSearch) => `
      SELECT TOP (${DRILLDOWN_LIMIT})
        WhsCode,
        CAST(WhsName AS NVARCHAR(150)) AS WhsName,
        ISNULL(Inactive, 'N') AS Inactive,
        NULLIF(LTRIM(RTRIM(
          ISNULL(City, '') +
          CASE WHEN NULLIF(City, '') IS NOT NULL AND NULLIF(Street, '') IS NOT NULL THEN ', ' ELSE '' END +
          ISNULL(Street, '')
        )), '') AS Location
      FROM dbo.OWHS WITH (NOLOCK)
      ${hasSearch ? "WHERE WhsCode LIKE @q OR WhsName LIKE @q OR City LIKE @q" : ""}
      ORDER BY WhsCode ASC
    `,
    mapRow: (r) => ({
      code: asString(r.WhsCode) ?? "—",
      name: asString(r.WhsName) ?? "—",
      status: asString(r.Inactive) === "Y" ? "Non-Aktif" : "Aktif",
      location: asString(r.Location) ?? "—",
    }),
  },
  users: {
    title: "Daftar User SAP",
    tableName: "OUSR",
    columns: [
      { key: "code", label: "User Code", mono: true },
      { key: "name", label: "Nama User" },
      { key: "dept", label: "Departemen" },
      { key: "role", label: "Tipe" },
      { key: "status", label: "Status", isStatus: true },
    ],
    buildQuery: (hasSearch) => `
      SELECT TOP (${DRILLDOWN_LIMIT})
        U.USER_CODE,
        CAST(U.U_NAME AS NVARCHAR(155)) AS U_NAME,
        CAST(D.Name AS NVARCHAR(100)) AS DeptName,
        ISNULL(U.SUPERUSER, 'N') AS SUPERUSER,
        ISNULL(U.Locked, 'N') AS Locked
      FROM dbo.OUSR U WITH (NOLOCK)
      LEFT JOIN dbo.OUDP D WITH (NOLOCK) ON U.Department = D.Code
      ${hasSearch ? "WHERE U.USER_CODE LIKE @q OR U.U_NAME LIKE @q OR D.Name LIKE @q" : ""}
      ORDER BY U.USER_CODE ASC
    `,
    mapRow: (r) => ({
      code: asString(r.USER_CODE) ?? "—",
      name: asString(r.U_NAME) ?? "—",
      dept: asString(r.DeptName) ?? "—",
      role: asString(r.SUPERUSER) === "Y" ? "Superuser" : "Regular",
      status: asString(r.Locked) === "Y" ? "Terkunci" : "Aktif",
    }),
  },
};

async function getCompaniesDrilldown(
  searchQuery: string,
  session: SapConnectionConfig
): Promise<DrilldownResponse> {
  const [activeDbRes, serverDbRes] = await Promise.all([
    safeQuery<ServerContextRow>(
      `SELECT CAST(DB_NAME() AS NVARCHAR(128)) AS activeDb, CAST(@@SERVERNAME AS NVARCHAR(128)) AS serverName`,
      [],
      session
    ),
    safeQuery<SysDatabaseRow>(
      `SELECT CAST(name AS NVARCHAR(128)) AS name, CAST(state_desc AS NVARCHAR(60)) AS stateDesc FROM sys.databases WITH (NOLOCK) WHERE database_id > 4 ORDER BY name ASC`,
      [],
      session
    ),
  ]);

  const activeDb =
    (activeDbRes.ok ? activeDbRes.rows[0]?.activeDb : null) ?? session.database;
  const dbNames = serverDbRes.ok
    ? serverDbRes.rows.map((r) => r.name)
    : [activeDb];

  const qLower = searchQuery.trim().toLowerCase();

  const rows = COMPANY_ENTITIES.filter((entity) => {
    if (!qLower) return true;
    return (
      entity.code.toLowerCase().includes(qLower) ||
      entity.name.toLowerCase().includes(qLower) ||
      entity.description.toLowerCase().includes(qLower)
    );
  }).map((entity) => {
    const matchedDbs = dbNames.filter((db) =>
      entity.keywords.some((kw) => db.toLowerCase().includes(kw))
    );
    const hasActiveDb = matchedDbs.some(
      (db) => db.toLowerCase() === activeDb.toLowerCase()
    );

    return {
      code: entity.code,
      name: entity.name,
      description: entity.description,
      databases: matchedDbs.length > 0 ? matchedDbs.join(", ") : "—",
      status: hasActiveDb ? "Aktif" : "Terdaftar",
    };
  });

  return {
    metric: "companies",
    title: "Daftar Perusahaan (5 Entitas)",
    tableName: "5 Entitas",
    totalMatched: rows.length,
    truncated: false,
    columns: [
      { key: "code", label: "Kode", mono: true },
      { key: "name", label: "Nama Perusahaan" },
      { key: "description", label: "Keterangan" },
      { key: "databases", label: "Database Terdeteksi", mono: true },
      { key: "status", label: "Status", isStatus: true },
    ],
    rows,
  };
}

export async function getOverviewDrilldown(
  metric: OverviewMetricKey,
  searchQuery = ""
): Promise<DrilldownResponse> {
  const session = await getActiveSessionConfig();

  if (metric === "companies") {
    return getCompaniesDrilldown(searchQuery, session);
  }

  const def = DRILLDOWN_DEFINITIONS[metric];
  if (!def) {
    throw new Error("Kategori ringkasan tidak valid.");
  }

  const trimmed = searchQuery.trim();
  const hasSearch = trimmed.length > 0;
  const params: SapQueryParam[] = hasSearch
    ? [{ name: "q", type: mssqlTypes.NVarChar(120), value: `%${trimmed}%` }]
    : [];

  const sql = def.buildQuery(hasSearch);
  const rawRows = await executeSapReadOnlyQuery<Record<string, unknown>>(
    sql,
    params,
    session
  );

  return {
    metric,
    title: def.title,
    tableName: def.tableName,
    totalMatched: rawRows.length,
    truncated: rawRows.length >= DRILLDOWN_LIMIT,
    columns: def.columns,
    rows: rawRows.map(def.mapRow),
  };
}
