import { NextResponse } from "next/server";
import { handleSapApiError } from "@/lib/db/api-error";
import { getSapSystemOverview } from "@/services/sap-overview.service";

export async function GET() {
  try {
    const data = await getSapSystemOverview();
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleSapApiError(error, "Tidak dapat memuat Ringkasan Sistem");
  }
}
