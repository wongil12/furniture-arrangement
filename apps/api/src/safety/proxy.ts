import { hkdfSync, createHmac } from "node:crypto";
import { isIP } from "node:net";
import { dependencyUnavailable } from "../ops/index.js";

export interface TrustedProxyPolicy {
  readonly cidrs: readonly string[];
  readonly forwardedHeader: "x-forwarded-for";
}

export interface ClientAddressResolver { resolve(peerAddress: string, xForwardedFor?: string): Uint8Array }
export interface AnonymousMarkerProvider { markers(ip: Uint8Array, nowMs: number): MarkerSet }

interface ParsedCidr { readonly bytes: Uint8Array; readonly prefix: number }

function parseIpv4(input: string): Uint8Array {
  const parts = input.split(".");
  if (parts.length !== 4) throw new TypeError("Invalid IP address");
  const numbers = parts.map((part) => {
    if (!/^(?:0|[1-9][0-9]{0,2})$/u.test(part)) throw new TypeError("Invalid IP address");
    const value = Number(part);
    if (value > 255) throw new TypeError("Invalid IP address");
    return value;
  });
  return Uint8Array.from(numbers);
}

function parseIpv6(input: string): Uint8Array {
  const mapped = /^::ffff:([0-9.]+)$/iu.exec(input);
  if (mapped?.[1]) return parseIpv4(mapped[1]);
  if (input.includes("%") || isIP(input) !== 6) throw new TypeError("Invalid IP address");
  const double = input.split("::");
  if (double.length > 2) throw new TypeError("Invalid IP address");
  const left = double[0] ? double[0].split(":") : [];
  const right = double[1] ? double[1].split(":") : [];
  const parseGroup = (part: string): number => {
    if (!/^[0-9a-f]{1,4}$/iu.test(part)) throw new TypeError("Invalid IP address");
    return Number.parseInt(part, 16);
  };
  const groups = [...left.map(parseGroup), ...Array(Math.max(0, 8 - left.length - right.length)).fill(0) as number[], ...right.map(parseGroup)];
  if (groups.length !== 8) throw new TypeError("Invalid IP address");
  const bytes = new Uint8Array(16);
  groups.forEach((group, index) => {
    bytes[index * 2] = group >>> 8;
    bytes[index * 2 + 1] = group & 0xff;
  });
  // Normalize the full IPv4-mapped form, not only ::ffff dotted notation.
  if (bytes.slice(0, 10).every((value) => value === 0) && bytes[10] === 0xff && bytes[11] === 0xff) return bytes.slice(12);
  return bytes;
}

export function canonicalIpBytes(input: string): Uint8Array {
  if (input.trim() !== input || input.includes(":") && /:\d+$/u.test(input) && isIP(input) === 0 || input.includes("%")) throw new TypeError("Invalid IP address");
  const version = isIP(input);
  if (version === 4) return parseIpv4(input);
  if (version === 6) return parseIpv6(input);
  throw new TypeError("Invalid IP address");
}

function parseCidr(input: string): ParsedCidr {
  const [address, prefixText, ...extra] = input.split("/");
  if (!address || !prefixText || extra.length > 0 || !/^\d+$/u.test(prefixText)) throw new TypeError("Invalid trusted proxy CIDR");
  const bytes = canonicalIpBytes(address);
  const prefix = Number(prefixText);
  if (prefix < 0 || prefix > bytes.length * 8) throw new TypeError("Invalid trusted proxy CIDR");
  return { bytes, prefix };
}

function matchesCidr(address: Uint8Array, cidr: ParsedCidr): boolean {
  if (address.length !== cidr.bytes.length) return false;
  const full = Math.floor(cidr.prefix / 8);
  for (let index = 0; index < full; index += 1) if (address[index] !== cidr.bytes[index]) return false;
  const remaining = cidr.prefix % 8;
  if (remaining === 0) return true;
  const mask = 0xff << (8 - remaining) & 0xff;
  return (address[full]! & mask) === (cidr.bytes[full]! & mask);
}

export class TrustedProxyResolver implements ClientAddressResolver {
  readonly #trusted: readonly ParsedCidr[];

  constructor(policy: TrustedProxyPolicy) {
    if (policy.forwardedHeader !== "x-forwarded-for" || policy.cidrs.length === 0) throw new TypeError("Trusted proxy topology is missing");
    this.#trusted = Object.freeze(policy.cidrs.map(parseCidr));
  }

  resolve(peerAddress: string, xForwardedFor?: string): Uint8Array {
    const peer = canonicalIpBytes(peerAddress);
    if (!this.#isTrusted(peer)) return peer;
    if (!xForwardedFor) throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
    const forwarded = xForwardedFor.split(",").map((value) => value.trim());
    if (forwarded.length === 0 || forwarded.some((value) => value.length === 0)) throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
    let parsed: Uint8Array[];
    try {
      parsed = forwarded.map(canonicalIpBytes);
    } catch {
      throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
    }
    const chain = [...parsed, peer];
    for (let index = chain.length - 1; index >= 0; index -= 1) {
      const candidate = chain[index]!;
      if (!this.#isTrusted(candidate)) return candidate;
    }
    throw dependencyUnavailable("SAFETY_DEPENDENCY_UNAVAILABLE");
  }

  #isTrusted(address: Uint8Array): boolean {
    return this.#trusted.some((cidr) => matchesCidr(address, cidr));
  }
}

export interface MarkerSet {
  readonly current: string;
  readonly previous: string;
  readonly expiresAtMs: number;
}

function utcDay(nowMs: number, offsetDays = 0): string {
  const date = new Date(nowMs + offsetDays * 86_400_000);
  return date.toISOString().slice(0, 10);
}

export class AnonymousIpMarker implements AnonymousMarkerProvider {
  readonly #master: Uint8Array;

  constructor(master: Uint8Array) {
    if (master.byteLength < 32) throw new TypeError("HMAC master must contain at least 256 bits");
    this.#master = new Uint8Array(master);
  }

  markers(ip: Uint8Array, nowMs: number): MarkerSet {
    const currentDay = utcDay(nowMs);
    const previousDay = utcDay(nowMs, -1);
    return {
      current: this.#marker(ip, currentDay),
      previous: this.#marker(ip, previousDay),
      expiresAtMs: nowMs + 86_400_000,
    };
  }

  #marker(ip: Uint8Array, day: string): string {
    const key = hkdfSync("sha256", this.#master, Buffer.from("furniture-report-rate-v1"), Buffer.from(`UTC-${day}`), 32);
    return createHmac("sha256", Buffer.from(key)).update(ip).update(Uint8Array.of(0)).update("anonymous-report").digest("base64url");
  }
}
