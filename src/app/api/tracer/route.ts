import { NextRequest, NextResponse } from "next/server";
import { handleSapApiError } from "@/lib/db/api-error";
import { traceProcureToPayDocuments } from "@/services/sap-tracer.service";
import type { P2PDocumentType, TracerSearchMode } from "@/types/sap-tracer";

const VALID_DOC_TYPES = new Set<P2PDocumentType>([
  "PR",
  "PO",
  "GRPO",
  "AP_INVOICE",
]);

const VALID_MODES = new Set<TracerSearchMode>(["docNum", "project"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const mode = (searchParams.get("mode") ?? "docNum") as TracerSearchMode;
  const docType = (searchParams.get("docType") ?? "PO") as P2PDocumentType;
  const query = searchParams.get("query") ?? "";

  if (!VALID_MODES.has(mode)) {
    return NextResponse.json(
      { error: "Mode pencarian tidak valid. Gunakan 'docNum' atau 'project'." },
      { status: 400 }
    );
  }

  if (!VALID_DOC_TYPES.has(docType)) {
    return NextResponse.json(
      {
        error:
          "Jenis dokumen tidak valid. Pilih PR, PO, GRPO, atau AP_INVOICE.",
      },
      { status: 400 }
    );
  }

  if (!query.trim()) {
    return NextResponse.json(
      {
        error:
          mode === "docNum"
            ? "Nomor Dokumen (DocNum) wajib diisi."
            : "Kode Proyek (Project) wajib diisi.",
      },
      { status: 400 }
    );
  }

  if (mode === "docNum" && !/^\d+$/.test(query.trim())) {
    return NextResponse.json(
      {
        error:
          "Nomor Dokumen (DocNum) harus berupa angka bulat positif (contoh: 100245).",
      },
      { status: 400 }
    );
  }

  try {
    const result = await traceProcureToPayDocuments({
      mode,
      docType,
      query,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleSapApiError(error, "Gagal melacak dokumen SAP");
  }
}
