import { NextResponse } from "next/server";
import { SapNotConnectedError } from "@/lib/db/sap-client";

export function handleSapApiError(error: unknown, prefix: string) {
  if (error instanceof SapNotConnectedError) {
    return NextResponse.json(
      {
        code: error.code,
        error: error.message,
      },
      { status: 401 }
    );
  }

  const message =
    error instanceof Error ? error.message : "Terjadi kesalahan pada SQL Server SAP.";

  return NextResponse.json(
    { error: `${prefix}: ${message}` },
    { status: 500 }
  );
}
