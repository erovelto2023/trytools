import { createPrivateKey, type KeyObject } from "node:crypto";
import { dbConnect } from "../mongodb.ts";
import { LicenseSigningKey } from "./models.ts";
import { createOfflineKeyPair, signOfflineToken } from "./offline-token.ts";
import { getLicenseSettings } from "./settings.ts";

export type OfflineGrant = {
  token: string;
  expiresAt: string;
  /** Raw 32-byte Ed25519 public key, base64. */
  publicKey: string;
};

let cachedSigningKey: { publicKey: string; privateKey: KeyObject } | null = null;

/** Loads the server's offline signing key from the database, creating it once. */
async function getSigningKey(): Promise<{ publicKey: string; privateKey: KeyObject }> {
  if (cachedSigningKey) return cachedSigningKey;
  await dbConnect();

  let doc = await LicenseSigningKey.findOne({ keyId: "default" }).lean();
  if (!doc) {
    const pair = createOfflineKeyPair();
    await LicenseSigningKey.updateOne(
      { keyId: "default" },
      {
        $setOnInsert: {
          keyId: "default",
          publicKey: pair.publicKey,
          privateKey: pair.privateKey,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );
    doc = await LicenseSigningKey.findOne({ keyId: "default" }).lean();
  }
  if (!doc) throw new Error("The offline signing key could not be loaded.");

  cachedSigningKey = {
    publicKey: doc.publicKey,
    privateKey: createPrivateKey({
      key: Buffer.from(doc.privateKey, "base64"),
      format: "der",
      type: "pkcs8",
    }),
  };
  return cachedSigningKey;
}

/**
 * Signs a short-lived offline token for an active device. `exp` is the grace
 * period, or the license expiry when that is sooner. Returns null when the
 * license is already expired.
 */
export async function issueOfflineGrant(input: {
  appKeyHash: string;
  license: { _id: unknown; keyNormalized: string; plan?: string; expiresAt?: Date | string | null };
  deviceId: string;
  now?: Date;
  productId?: string;
  features?: string[];
  versionLimit?: string;
}): Promise<OfflineGrant | null> {
  const { publicKey, privateKey } = await getSigningKey();
  const settings = await getLicenseSettings().catch(() => null);
  const signed = signOfflineToken(
    {
      licenseId: String(input.license._id),
      appKeyHash: input.appKeyHash,
      licenseKeyNormalized: input.license.keyNormalized,
      deviceId: input.deviceId,
      plan: String(input.license.plan ?? "Standard"),
      now: input.now ?? new Date(),
      graceDays: settings?.offlineGraceDays ?? 7,
      licenseExpiresAt: input.license.expiresAt ? new Date(input.license.expiresAt) : null,
      productId: input.productId,
      features: input.features,
      versionLimit: input.versionLimit,
    },
    privateKey
  );
  if (!signed) return null;
  return { token: signed.token, expiresAt: signed.expiresAt, publicKey };
}
