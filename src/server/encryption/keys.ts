import crypto from "node:crypto";

function masterKey(): Buffer {
  const key = process.env.FIELD_ENCRYPTION_KEY;
  if (!key) throw new Error("FIELD_ENCRYPTION_KEY is not set");
  const buf = Buffer.from(key, "base64");
  if (buf.length !== 32) {
    throw new Error("FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes");
  }
  return buf;
}

function derive(info: string): Buffer {
  return Buffer.from(crypto.hkdfSync("sha256", masterKey(), Buffer.alloc(0), info, 32));
}

export function encryptionKey(): Buffer {
  return derive("optima-field-encryption");
}

export function lookupHashKey(): Buffer {
  return derive("optima-lookup-hash");
}
