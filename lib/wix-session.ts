import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const COOKIE_NAME = "form_flow_wix_session";
const STATE_COOKIE_NAME = "form_flow_oauth_state";

function encryptionKey() {
  const secret = process.env.FORM_FLOW_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Form Flow session encryption is not configured.");
  return createHash("sha256").update(secret).digest();
}

export function seal(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function unseal<T>(value: string): T {
  const buffer = Buffer.from(value, "base64url");
  if (buffer.length < 29) throw new Error("Invalid session payload.");
  const iv = buffer.subarray(0, 12);
  const tag = buffer.subarray(12, 28);
  const encrypted = buffer.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  return JSON.parse(decrypted) as T;
}

export function sessionCookieName() { return COOKIE_NAME; }
export function stateCookieName() { return STATE_COOKIE_NAME; }
export function randomOAuthValue(bytes = 32) { return randomBytes(bytes).toString("base64url"); }
export function pkceChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}
