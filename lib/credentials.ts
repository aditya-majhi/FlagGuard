import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

function key() {
  const raw = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (!raw) throw new Error("Set CREDENTIAL_ENCRYPTION_KEY before saving integrations.");
  const value = Buffer.from(raw, /^[0-9a-f]{64}$/i.test(raw) ? "hex" : "base64");
  if (value.length !== 32) throw new Error("CREDENTIAL_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  return value;
}

const LOCAL_OWNER_EMAIL = "local@flagguard.local";
async function localOwnerId() {
  const owner = await db.user.upsert({ where: { email: LOCAL_OWNER_EMAIL }, update: {}, create: { email: LOCAL_OWNER_EMAIL, passwordHash: "local-only" } });
  return owner.id;
}
export async function saveCredential(provider: string, secret: string, baseUrl?: string) {
  const userId = await localOwnerId();
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", key(), iv); const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]); const authTag = cipher.getAuthTag();
  return db.integrationCredential.upsert({ where: { userId_provider: { userId, provider } }, update: { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), authTag: authTag.toString("base64"), baseUrl }, create: { userId, provider, ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), authTag: authTag.toString("base64"), baseUrl } });
}
export async function readCredential(provider: string) {
  const userId = await localOwnerId();
  const item = await db.integrationCredential.findUnique({ where: { userId_provider: { userId, provider } } });
  if (!item) return null;
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(item.iv, "base64")); decipher.setAuthTag(Buffer.from(item.authTag, "base64"));
  return { secret: Buffer.concat([decipher.update(Buffer.from(item.ciphertext, "base64")), decipher.final()]).toString("utf8"), baseUrl: item.baseUrl };
}
export async function credentialStatus() { const userId = await localOwnerId(); const rows = await db.integrationCredential.findMany({ where: { userId }, select: { provider: true, baseUrl: true, updatedAt: true } }); return rows.map(row => ({ provider: row.provider, baseUrl: row.baseUrl, updatedAt: row.updatedAt })); }
export async function deleteCredential(provider: string) { const userId = await localOwnerId(); await db.integrationCredential.deleteMany({ where: { userId, provider } }); }
