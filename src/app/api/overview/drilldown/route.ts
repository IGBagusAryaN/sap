import { NextRequest, NextResponse } from "next/server";
import { handleSapApiError } from "@/lib/db/api-error";
import { getOverviewDrilldown } from "@/services/sap-overview.service";
import type { OverviewMetricKey } from "@/types/sap-overview";

const VALID_METRICS = new Set<OverviewMetricKey>([
  "companies",
  "warehouses",
  "users",
]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const metric = searchParams.get("metric") as OverviewMetricKey | null;
  const query = searchParams.get("q") ?? "";

  if (!metric || !VALID_METRICS.has(metric)) {
    return NextResponse.json(
      { error: "Parameter metrik tidak valid." },
      { status: 400 }
    );
  }

  try {
    const data = await getOverviewDrilldown(metric, query);
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleSapApiError(error, "Gagal memuat detail");
  }
}
