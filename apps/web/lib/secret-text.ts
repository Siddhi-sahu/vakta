import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

function readKey(key: string): Buffer {
  const bytes = Buffer.from(key, "base64");
  if (bytes.length !== 32) throw new Error("PHONE_ENCRYPTION_KEY must be 32 bytes in base64. Create one with: openssl rand -base64 32");
  return bytes;
}

/** Encrypts text for one owner. Copied to another owner's row, it can't be read. */
export function encrypt(text: string, key: string, owner: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readKey(key), iv).setAAD(Buffer.from(owner));
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

export function decrypt(secret: string, key: string, owner: string): string {
  const [version, iv, tag, data] = secret.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unreadable encrypted text");
  const decipher = createDecipheriv("aes-256-gcm", readKey(key), Buffer.from(iv, "base64url"), { authTagLength: 16 })
    .setAAD(Buffer.from(owner)).setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

const hash = (text: string) => createHash("sha256").update(text).digest();

/** Compares without giving away, by how long it takes, how much of a guess was right. */
export const sameText = (one: string, two: string): boolean => timingSafeEqual(hash(one), hash(two));

/** Checks an `Authorization: Bearer` header. Nothing gets in when the secret isn't set. */
export function hasSecret(header: string | null, secret: string | undefined): boolean {
  return Boolean(secret && secret.length >= 16 && header && sameText(header, `Bearer ${secret}`));
}
