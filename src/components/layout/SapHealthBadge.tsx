"use client";

import { useState } from "react";
import { Unplug } from "lucide-react";
import { useSapConnection } from "@/components/layout/SapConnectionProvider";
import { cn } from "@/lib/utils/cn";

export function SapHealthBadge() {
  const {
    connected,
    checking,
    session,
    serverInfo,
    openConnectModal,
    disconnect,
  } = useSapConnection();

  const [disconnecting, setDisconnecting] = useState(false);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    await disconnect();
    setDisconnecting(false);
  };

  if (connected && session) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={openConnectModal}
          title={
            serverInfo?.hasWritePermissions
              ? "Terhubung (Peringatan: user SQL memiliki izin tulis) · Klik untuk ganti database"
              : "Terhubung dalam mode Read-Only · Klik untuk ganti database"
          }
          className="inline-flex h-7 items-center gap-2 rounded-md border border-zinc-200 px-2.5 text-xs text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 dark:border-white/[0.08] dark:text-zinc-200 dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05]"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500",
              checking && "animate-pulse"
            )}
          />
          <span className="max-w-[200px] truncate font-mono text-[11.5px]">
            Terhubung · {session.database}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleDisconnect()}
          disabled={disconnecting}
          title="Putuskan koneksi SAP dan hapus sesi"
          aria-label="Putuskan koneksi SAP"
          className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 px-2 text-[11px] font-medium text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
        >
          <Unplug className="h-3 w-3" />
          <span className="hidden sm:inline">Putuskan</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={openConnectModal}
      title="Hubungkan ke SQL Server SAP B1"
      className="inline-flex h-7 items-center gap-2 rounded-md border border-zinc-200 px-2.5 text-xs text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-300 dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05] dark:hover:text-zinc-100"
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500",
          checking && "animate-pulse"
        )}
      />
      <span>{checking ? "Memeriksa..." : "Belum Terhubung"}</span>
    </button>
  );
}
