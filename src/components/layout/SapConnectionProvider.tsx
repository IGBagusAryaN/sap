"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Loader2, Lock, X } from "lucide-react";
import { useModalReveal } from "@/lib/gsap/hooks";
import { cn } from "@/lib/utils/cn";
import type {
  SapConnectionStatusResponse,
  SapSessionPublicInfo,
} from "@/types/sap-connection";

interface SapConnectionContextValue {
  connected: boolean;
  checking: boolean;
  session: SapSessionPublicInfo | null;
  serverInfo: SapConnectionStatusResponse["serverInfo"];
  connectionVersion: number;
  modalOpen: boolean;
  openConnectModal: () => void;
  closeConnectModal: () => void;
  disconnect: () => Promise<void>;
  refreshStatus: () => Promise<void>;
}

const SapConnectionContext = createContext<SapConnectionContextValue | null>(
  null
);

const QUICK_DB_PRESETS = [
  "simetri_live2018_trial",
  "SMP",
  "SPS",
  "SDS",
  "Everest",
  "MetalPart",
];

export function SapConnectionProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState<SapSessionPublicInfo | null>(null);
  const [serverInfo, setServerInfo] =
    useState<SapConnectionStatusResponse["serverInfo"]>(undefined);
  const [connectionVersion, setConnectionVersion] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  // Form state (default LAN host & port; password never persisted anywhere)
  const [host, setHost] = useState("192.168.1.10");
  const [port, setPort] = useState("1433");
  const [database, setDatabase] = useState("simetri_live2018_trial");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [encrypt, setEncrypt] = useState(false);
  const [trustServerCertificate, setTrustServerCertificate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const autoOpenedOnceRef = useRef(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalReveal(dialogRef, backdropRef, modalOpen);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/connection/status", { cache: "no-store" });
      return (await res.json()) as SapConnectionStatusResponse;
    } catch {
      return {
        connected: false,
        session: null,
      } satisfies SapConnectionStatusResponse;
    }
  }, []);

  const applyStatus = useCallback((status: SapConnectionStatusResponse) => {
    setConnected(status.connected);
    setSession(status.session);
    setServerInfo(status.serverInfo);

    if (status.session) {
      setHost(status.session.host);
      setPort(String(status.session.port));
      setDatabase(status.session.database);
      setUsername(status.session.username);
      setEncrypt(status.session.encrypt);
      setTrustServerCertificate(status.session.trustServerCertificate);
    }

    if (!status.connected && !autoOpenedOnceRef.current) {
      autoOpenedOnceRef.current = true;
      setModalOpen(true);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    const status = await fetchStatus();
    applyStatus(status);
    setChecking(false);
  }, [applyStatus, fetchStatus]);

  useEffect(() => {
    let active = true;
    void fetchStatus().then((status) => {
      if (!active) return;
      applyStatus(status);
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [applyStatus, fetchStatus]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const openConnectModal = useCallback(() => {
    setFormError(null);
    if (session) {
      setHost(session.host);
      setPort(String(session.port));
      setDatabase(session.database);
      setUsername(session.username);
      setEncrypt(session.encrypt);
      setTrustServerCertificate(session.trustServerCertificate);
    }
    setModalOpen(true);
  }, [session]);

  const closeConnectModal = useCallback(() => {
    setFormError(null);
    setModalOpen(false);
  }, []);

  const disconnect = useCallback(async () => {
    setChecking(true);
    try {
      await fetch("/api/connection/disconnect", {
        method: "POST",
        cache: "no-store",
      });
    } finally {
      setConnected(false);
      setSession(null);
      setServerInfo(undefined);
      setPassword("");
      setConnectionVersion((v) => v + 1);
      setChecking(false);
    }
  }, []);

  const handleConnectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/connection/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          host: host.trim(),
          port: Number.parseInt(port, 10) || 1433,
          database: database.trim(),
          username: username.trim(),
          password,
          encrypt,
          trustServerCertificate,
        }),
      });

      const payload = (await res.json()) as {
        connected?: boolean;
        session?: SapSessionPublicInfo;
        health?: {
          serverInfo?: {
            serverName: string;
            currentDatabase: string;
            hasWritePermissions: boolean;
            latencyMs: number;
          };
        };
        error?: string;
      };

      if (!res.ok || !payload.connected || !payload.session) {
        setFormError(
          payload.error ?? "Gagal menghubungkan ke SQL Server SAP."
        );
        return;
      }

      setConnected(true);
      setSession(payload.session);
      setServerInfo(payload.health?.serverInfo);
      setPassword("");
      setModalOpen(false);
      setConnectionVersion((v) => v + 1);
    } catch {
      setFormError("Tidak dapat menghubungi endpoint koneksi server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SapConnectionContext.Provider
      value={{
        connected,
        checking,
        session,
        serverInfo,
        connectionVersion,
        modalOpen,
        openConnectModal,
        closeConnectModal,
        disconnect,
        refreshStatus,
      }}
    >
      {children}

      {modalOpen && (
        <div
          ref={backdropRef}
          onClick={closeConnectModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sap-connect-modal-title"
        >
          <div
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-zinc-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#111113]"
          >
            {/* Header Modal */}
            <div className="flex items-start justify-between border-b border-zinc-200 px-6 py-4 dark:border-white/[0.06]">
              <div>
                <h2
                  id="sap-connect-modal-title"
                  className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
                >
                  Koneksi Database SAP
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Hubungkan ke SQL Server SAP Business One dalam mode Read-Only.
                </p>
              </div>
              <button
                type="button"
                onClick={closeConnectModal}
                aria-label="Tutup jendela koneksi"
                className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Koneksi */}
            <form onSubmit={(e) => void handleConnectSubmit(e)}>
              <div className="space-y-4 px-6 py-5 text-xs">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-rose-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-rose-400"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span className="leading-relaxed">{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="sap-host"
                      className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Server Host / IP
                    </label>
                    <input
                      id="sap-host"
                      type="text"
                      required
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      placeholder="192.168.1.10"
                      className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs text-zinc-950 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sap-port"
                      className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Port
                    </label>
                    <input
                      id="sap-port"
                      type="number"
                      min={1}
                      max={65535}
                      required
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs tabular-nums text-zinc-950 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="sap-database"
                      className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Database Perusahaan
                    </label>
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                      Pilih cepat atau ketik nama DB
                    </span>
                  </div>
                  <input
                    id="sap-database"
                    type="text"
                    required
                    value={database}
                    onChange={(e) => setDatabase(e.target.value)}
                    placeholder="Nama database SQL Server"
                    className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs text-zinc-950 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK_DB_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDatabase(preset)}
                        className={cn(
                          "rounded border px-2 py-0.5 font-mono text-[10.5px] transition-colors",
                          database === preset
                            ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                            : "border-zinc-200 text-zinc-500 hover:border-zinc-300 hover:text-zinc-900 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:border-white/[0.16] dark:hover:text-zinc-100"
                        )}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sap-username"
                      className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Username SQL (Read-Only)
                    </label>
                    <input
                      id="sap-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="sap_readonly"
                      className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs text-zinc-950 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sap-password"
                      className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Password
                    </label>
                    <input
                      id="sap-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-xs text-zinc-950 focus:border-zinc-400 focus:outline-none dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* Opsi Enkripsi Transport */}
                <div className="flex flex-wrap items-center gap-5 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encrypt}
                      onChange={(e) => setEncrypt(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                    />
                    Encrypt TLS
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={trustServerCertificate}
                      onChange={(e) =>
                        setTrustServerCertificate(e.target.checked)
                      }
                      className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-zinc-100"
                    />
                    Trust Server Certificate
                  </label>
                </div>

                {/* Catatan Keamanan */}
                <div className="flex items-start gap-2 border-t border-zinc-200 pt-3.5 text-[11px] leading-relaxed text-zinc-400 dark:border-white/[0.06] dark:text-zinc-500">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    Kredensial dienkripsi di sesi browser sementara (HttpOnly
                    Cookie) dan tidak pernah disimpan ke file atau database
                    lokal.
                  </span>
                </div>
              </div>

              {/* Footer Aksi */}
              <div className="flex items-center justify-between border-t border-zinc-200 px-6 py-3.5 dark:border-white/[0.06]">
                <div>
                  {connected && (
                    <button
                      type="button"
                      onClick={() =>
                        void disconnect().then(() => setModalOpen(false))
                      }
                      className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-zinc-100 dark:border-white/[0.08] dark:text-rose-400 dark:hover:bg-white/[0.05]"
                    >
                      Putuskan
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeConnectModal}
                    className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.05]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                  >
                    {submitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {connected ? "Ganti / Hubungkan" : "Hubungkan"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </SapConnectionContext.Provider>
  );
}

export function useSapConnection(): SapConnectionContextValue {
  const ctx = useContext(SapConnectionContext);
  if (!ctx) {
    throw new Error(
      "useSapConnection must be used within a SapConnectionProvider"
    );
  }
  return ctx;
}
