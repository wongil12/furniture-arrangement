import { createHmac, timingSafeEqual } from "node:crypto";
import { Tf03ApiError } from "./model.js";

export class SignedCursorCodec {
  constructor(private readonly secret: string) {
    if (secret.length < 32) throw new Error("cursor secret must have at least 32 characters");
  }

  encode(payload: Readonly<Record<string, string | number>>): string {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${body}.${this.sign(body)}`;
  }

  decode(cursor: string): Readonly<Record<string, unknown>> {
    const [body, signature, extra] = cursor.split(".");
    if (!body || !signature || extra !== undefined) throw this.invalid();
    const expected = Buffer.from(this.sign(body));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw this.invalid();
    try {
      const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw this.invalid();
      return parsed as Readonly<Record<string, unknown>>;
    } catch (error) {
      if (error instanceof Tf03ApiError) throw error;
      throw this.invalid();
    }
  }

  private sign(body: string): string {
    return createHmac("sha256", this.secret).update(body).digest("base64url");
  }

  private invalid(): Tf03ApiError {
    return new Tf03ApiError(400, "INVALID_CURSOR", "cursor를 확인해 주세요.");
  }
}

