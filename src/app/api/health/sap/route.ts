import { NextResponse } from "next/server";
import { checkSapDatabaseHealth } from "@/services/sap-health.service";

export async function GET() {
  const report = await checkSapDatabaseHealth();
  const httpStatus =
    report.status === "connected"
      ? 200
      : report.status === "unconfigured"
        ? 401
        : 503;

  return NextResponse.json(report, {
    status: httpStatus,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
