import { NextResponse } from "next/server";
import {
  getSapSessionFromCookies,
  toPublicSessionInfo,
} from "@/lib/auth/sap-session";
import { checkSapDatabaseHealth } from "@/services/sap-health.service";
import type { SapConnectionStatusResponse } from "@/types/sap-connection";

export async function GET() {
  const session = await getSapSessionFromCookies();

  if (!session) {
    const empty: SapConnectionStatusResponse = {
      connected: false,
      session: null,
    };
    return NextResponse.json(empty, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const health = await checkSapDatabaseHealth(session);

  if (health.status !== "connected") {
    const offline: SapConnectionStatusResponse = {
      connected: false,
      session: toPublicSessionInfo(session),
    };
    return NextResponse.json(offline, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const ok: SapConnectionStatusResponse = {
    connected: true,
    session: toPublicSessionInfo(session),
    serverInfo: health.serverInfo
      ? {
          serverName: health.serverInfo.serverName,
          currentDatabase: health.serverInfo.currentDatabase,
          hasWritePermissions: health.serverInfo.hasWritePermissions,
          latencyMs: health.serverInfo.latencyMs,
        }
      : undefined,
  };

  return NextResponse.json(ok, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
