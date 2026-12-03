import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type {
  SapConnectionConfig,
  SapSessionPublicInfo,
} from "@/types/sap-connection";

export const SAP_SESSION_COOKIE_NAME = "sap_session";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

declare global {
  var __sapSessionSecret: Buffer | undefined;
}

/**
 * Generates a fresh 256-bit secret key in memory per server startup.
 * Existing browser cookies automatically become invalid when the server restarts.
 */
function getInMemorySessionKey(): Buffer {
  if (!globalThis.__sapSessionSecret) {
    globalThis.__sapSessionSecret = crypto.randomBytes(32);
  }
  return globalThis.__sapSessionSecret;
}

export function encryptSapSession(config: SapConnectionConfig): string {
  const key = getInMemorySessionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const payload = JSON.stringify(config);
  const encrypted = Buffer.concat([
    cipher.update(payload, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptSapSession(token: string): SapConnectionConfig | null {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], "base64url");
    const authTag = Buffer.from(parts[1], "base64url");
    const ciphertext = Buffer.from(parts[2], "base64url");

    if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
      return null;
    }

    const key = getInMemorySessionKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as Partial<SapConnectionConfig>;
    if (
      typeof parsed.host !== "string" ||
      !parsed.host.trim() ||
      typeof parsed.port !== "number" ||
      !Number.isInteger(parsed.port) ||
      parsed.port <= 0 ||
      typeof parsed.database !== "string" ||
      !parsed.database.trim() ||
      typeof parsed.username !== "string" ||
      !parsed.username.trim() ||
      typeof parsed.password !== "string"
    ) {
      return null;
    }

    return {
      host: parsed.host.trim(),
      port: parsed.port,
      database: parsed.database.trim(),
      username: parsed.username.trim(),
      password: parsed.password,
      encrypt: Boolean(parsed.encrypt),
      trustServerCertificate: parsed.trustServerCertificate !== false,
    };
  } catch {
    return null;
  }
}

export async function getSapSessionFromCookies(): Promise<SapConnectionConfig | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SAP_SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return decryptSapSession(rawToken);
}

export function toPublicSessionInfo(
  config: SapConnectionConfig
): SapSessionPublicInfo {
  return {
    host: config.host,
    port: config.port,
    database: config.database,
    username: config.username,
    encrypt: config.encrypt,
    trustServerCertificate: config.trustServerCertificate,
  };
}

export function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  return request.nextUrl.protocol === "https:";
}
