import { NextRequest, NextResponse } from "next/server";
import { localDb } from "@/lib/db/local-db";

interface SaveNoteBody {
  objectName?: string;
  objectType?: string;
  note?: string;
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as SaveNoteBody;
    const objectName = (body.objectName ?? "").trim();
    const objectType = (body.objectType ?? "PROCEDURE").trim();
    const note = (body.note ?? "").trim();

    if (!objectName) {
      return NextResponse.json(
        { error: "Nama objek SP wajib diisi." },
        { status: 400 }
      );
    }

    if (!note) {
      await localDb.ruleNote.deleteMany({
        where: { objectName },
      });
      return NextResponse.json({ objectName, note: null }, { status: 200 });
    }

    const saved = await localDb.ruleNote.upsert({
      where: { objectName },
      update: { note, objectType },
      create: { objectName, objectType, note },
    });

    return NextResponse.json(
      { objectName: saved.objectName, note: saved.note },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyimpan catatan fungsi ke SQLite lokal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
