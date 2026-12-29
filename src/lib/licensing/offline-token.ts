import {
  createHash,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

/**
 * Signed offline license tokens (compact JWS, EdDSA over Ed25519).
 * The server signs after a successful activate or validate call. A client app
 * saves the token and the public key, then checks the token by itself when the
 * licensing server cannot be reached.
 */

export const OFFLINE_TOKEN_ISSUER = "trytools-licensing";
export const DEFAULT_OFFLINE_GRACE_DAYS = 7;
export const MAX_OFFLINE_GRACE_DAYS = 30;
const SPKI_ED25519_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const JWT_HEADER = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" }), "utf8").toString("base64url");

export type OfflineTokenClaims = {
  iss: string;
  /** License id. */
  sub: string;
  /** First 16 hex chars of sha256(app key). */
  app: string;
  /** First 16 hex chars of sha256(normalized license key). */
  lic: string;
  /** Device id the token was issued for. */
  did: string;
  plan: string;
  /** Product id, when known. */
  pid?: string;
  /** Unlocked feature keys. */
  feat?: string[];
  /** Max app version the license can run. */
  vl?: string;
  iat: number;
  exp: number;
};

/** Reads LICENSE_OFFLINE_GRACE_DAYS. Falls back to 7 days, clamped to 1..30. */
export function offlineGraceDays(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_OFFLINE_GRACE_DAYS;
  return Math.min(MAX_OFFLINE_GRACE_DAYS, Math.max(1, parsed));
}

/** Raw 32-byte Ed25519 public key (base64) and PKCS8 private key (base64 DER). */
export function createOfflineKeyPair(): { publicKey: string; privateKey: string } {
  const pair = generateKeyPairSync("ed25519");
  const publicDer = pair.publicKey.export({ format: "der", type: "spki" }) as Buffer;
  const privateDer = pair.privateKey.export({ format: "der", type: "pkcs8" }) as Buffer;
  return {
    publicKey: publicDer.subarray(publicDer.length - 32).toString("base64"),
    privateKey: privateDer.toString("base64"),
  };
}

/** First 16 hex chars of sha256(normalized license key); matches the `lic` claim. */
export function offlineLicenseBinding(normalizedKey: string): string {
  return createHash("sha256").update(normalizedKey, "utf8").digest("hex").slice(0, 16);
}

export function signOfflineToken(
  input: {
    licenseId: string;
    /** sha256(app key) hex from the app record. */
    appKeyHash: string;
    licenseKeyNormalized: string;
    deviceId: string;
    plan: string;
    now: Date;
    graceDays: number;
    licenseExpiresAt: Date | null;
    productId?: string;
    features?: string[];
    versionLimit?: string;
  },
  privateKey: KeyObject
): { token: string; expiresAt: string; claims: OfflineTokenClaims } | null {
  const iat = Math.floor(input.now.getTime() / 1000);
  let exp = iat + input.graceDays * 86400;
  if (input.licenseExpiresAt) {
    const licenseExp = Math.floor(input.licenseExpiresAt.getTime() / 1000);
    if (licenseExp <= iat) return null;
    exp = Math.min(exp, licenseExp);
  }

  const claims: OfflineTokenClaims = {
    iss: OFFLINE_TOKEN_ISSUER,
    sub: input.licenseId,
    app: input.appKeyHash.slice(0, 16),
    lic: offlineLicenseBinding(input.licenseKeyNormalized),
    did: input.deviceId,
    plan: input.plan,
    ...(input.productId ? { pid: input.productId } : {}),
    ...(input.features && input.features.length ? { feat: input.features.slice(0, 50) } : {}),
    ...(input.versionLimit ? { vl: input.versionLimit } : {}),
    iat,
    exp,
  };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = sign(null, Buffer.from(`${JWT_HEADER}.${payload}`), privateKey).toString("base64url");
  return {
    token: `${JWT_HEADER}.${payload}.${signature}`,
    expiresAt: new Date(exp * 1000).toISOString(),
    claims,
  };
}

/** Returns the claims of a valid, unexpired token, or null. Callers must still check app, lic and did. */
export function verifyOfflineToken(
  token: string,
  publicKey: string,
  now: Date = new Date()
): OfflineTokenClaims | null {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  if (!header || !payload || !signature) return null;

  try {
    const head = JSON.parse(Buffer.from(header, "base64url").toString("utf8")) as { alg?: string };
    if (head.alg !== "EdDSA") return null;
    const rawKey = Buffer.from(String(publicKey ?? ""), "base64");
    if (rawKey.length !== 32) return null;
    const key = createPublicKey({
      key: Buffer.concat([SPKI_ED25519_PREFIX, rawKey]),
      format: "der",
      type: "spki",
    });
    const ok = verify(
      null,
      Buffer.from(`${header}.${payload}`),
      key,
      Buffer.from(signature, "base64url")
    );
    if (!ok) return null;

    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<OfflineTokenClaims>;
    if (claims.iss !== OFFLINE_TOKEN_ISSUER || !claims.sub || !claims.app || !claims.lic || !claims.did) return null;
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= now.getTime()) return null;
    return {
      iss: OFFLINE_TOKEN_ISSUER,
      sub: String(claims.sub),
      app: String(claims.app),
      lic: String(claims.lic),
      did: String(claims.did),
      plan: String(claims.plan ?? ""),
      ...(typeof claims.pid === "string" && claims.pid ? { pid: claims.pid } : {}),
      ...(Array.isArray(claims.feat) ? { feat: claims.feat.map(String) } : {}),
      ...(typeof claims.vl === "string" && claims.vl ? { vl: claims.vl } : {}),
      iat: Number(claims.iat) || 0,
      exp: claims.exp,
    };
  } catch {
    return null;
  }
}
