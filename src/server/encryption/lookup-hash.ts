import crypto from "node:crypto";
import { lookupHashKey } from "./keys";

export function hashForLookup(value: string): string {
  return crypto.createHmac("sha256", lookupHashKey()).update(value).digest("hex");
}
