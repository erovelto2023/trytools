import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { dbConnect } from "@/lib/mongodb";
import { UserApiKey } from "@/lib/models";
import { isProvider } from "@/lib/ai-providers";

/**
 * Stores each user's own AI keys, encrypted with AES-256-GCM.
 * The key never goes back to the browser: the dashboard shows only the last
 * four characters. Server code reads a key with getUserKey().
 */

export type SavedKey = {
  provider: string;
  lastFour: string;
  updatedAt: string;
};

function secret(): Buffer {
  const raw = process.env.API_KEY_SECRET || process.env.JWT_SECRET;
  if (!raw) throw new Error("API_KEY_SECRET is not set. Add it to the site environment.");
  return createHash("sha256").update(raw).digest();
}

export function encryptKey(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
}

export function decryptKey(value: string): string | null {
  try {
    const [iv, tag, data] = value.split(".").map((part) => Buffer.from(part, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", secret(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export async function listUserKeys(email: string): Promise<SavedKey[]> {
  try {
    await dbConnect();
    const rows = await UserApiKey.find({ userEmail: email })
      .select("provider lastFour updatedAt")
      .sort({ provider: 1 })
      .lean();
    return rows.map((row) => ({
      provider: row.provider,
      lastFour: row.lastFour,
      updatedAt: row.updatedAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function saveUserKey(
  email: string,
  provider: string,
  key: string
): Promise<SavedKey> {
  if (!isProvider(provider)) throw new Error("Unknown provider");

  await dbConnect();
  const row = await UserApiKey.findOneAndUpdate(
    { userEmail: email, provider },
    {
      $set: {
        keyCipher: encryptKey(key),
        lastFour: key.slice(-4),
      },
      $setOnInsert: { userEmail: email, provider },
    },
    { upsert: true, new: true }
  ).lean();

  return {
    provider,
    lastFour: row?.lastFour ?? key.slice(-4),
    updatedAt: (row?.updatedAt ?? new Date()).toISOString(),
  };
}

export async function deleteUserKey(email: string, provider: string): Promise<void> {
  await dbConnect();
  await UserApiKey.deleteOne({ userEmail: email, provider });
}

/** The decrypted key for one provider, or null. Use this in AI features. */
export async function getUserKey(email: string, provider: string): Promise<string | null> {
  try {
    await dbConnect();
    const row = await UserApiKey.findOne({ userEmail: email, provider }).select("keyCipher").lean();
    if (!row) return null;
    return decryptKey(row.keyCipher);
  } catch {
    return null;
  }
}
