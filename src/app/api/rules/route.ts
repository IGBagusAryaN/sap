import { NextRequest, NextResponse } from "next/server";
import { handleSapApiError } from "@/lib/db/api-error";
import { exploreSapRules } from "@/services/sap-rules.service";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";

  try {
    const result = await exploreSapRules(query);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleSapApiError(error, "Gagal memuat Aturan Sistem");
  }
}
