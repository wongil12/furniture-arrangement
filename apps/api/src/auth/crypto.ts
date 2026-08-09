import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function randomOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export function sha256Base64Url(value: string): string {
  return createHash("sha256").update(value).digest("base64url");
}

export function constantTimeHashEqual(rawCandidate: string, expectedHex: string): boolean {
  const candidate = Buffer.from(sha256(rawCandidate), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}
