import { NextRequest, NextResponse } from "next/server";
import {
  encryptSapSession,
  getSapSessionFromCookies,
  isHttpsRequest,
  SAP_SESSION_COOKIE_NAME,
  toPublicSessionInfo,
} from "@/lib/auth/sap-session";
import { buildSapPoolKey, closeSapPoolForConfig } from "@/lib/db/sap-client";
import { checkSapDatabaseHealth } from "@/services/sap-health.service";
import type { SapConnectionConfig } from "@/types/sap-connection";

interface ConnectBody {
  host?: string;
  port?: number | string;
  database?: string;
  username?: string;
  password?: string;
  encrypt?: boolean;
  trustServerCertificate?: boolean;
}

export async function POST(request: NextRequest) {
  let body: ConnectBody;
  try {
    body = (await request.json()) as ConnectBody;
  } catch {
    return NextResponse.json(
      { error: "Format payload koneksi tidak valid." },
      { status: 400 }
    );
  }

  const host = (body.host ?? "").trim();
  const database = (body.database ?? "").trim();
  const username = (body.username ?? "").trim();
  const password = body.password ?? "";
  const parsedPort =
    typeof body.port === "number"
      ? body.port
      : Number.parseInt(String(body.port ?? "1433"), 10);

  if (!host || !database || !username || !password) {
    return NextResponse.json(
      {
        error:
          "Server Host, Database, Username SQL, dan Password wajib diisi.",
      },
      { status: 400 }
    );
  }

  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    return NextResponse.json(
      { error: "Port SQL Server harus berupa angka antara 1 dan 65535." },
      { status: 400 }
    );
  }

  const nextConfig: SapConnectionConfig = {
    host,
    port: parsedPort,
    database,
    username,
    password,
    encrypt: Boolean(body.encrypt),
    trustServerCertificate: body.trustServerCertificate !== false,
  };

  const health = await checkSapDatabaseHealth(nextConfig);

  if (health.status !== "connected") {
    await closeSapPoolForConfig(nextConfig);
    return NextResponse.json(
      {
        error: `Koneksi ke SQL Server gagal: ${health.message}`,
        health,
      },
      { status: 401 }
    );
  }

  // Tutup pool lama jika user berganti database/server/user dari sesi sebelumnya
  const previousSession = await getSapSessionFromCookies();
  if (
    previousSession &&
    buildSapPoolKey(previousSession) !== buildSapPoolKey(nextConfig)
  ) {
    await closeSapPoolForConfig(previousSession);
  }

  const encryptedToken = encryptSapSession(nextConfig);
  const response = NextResponse.json(
    {
      connected: true,
      session: toPublicSessionInfo(nextConfig),
      health,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );

  response.cookies.set({
    name: SAP_SESSION_COOKIE_NAME,
    value: encryptedToken,
    httpOnly: true,
    sameSite: "strict",
    secure: isHttpsRequest(request),
    path: "/",
  });

  return response;
}
