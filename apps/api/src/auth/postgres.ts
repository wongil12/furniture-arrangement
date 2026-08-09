import type { OidcTransaction, OidcTransactionStore } from "./oidc.js";
import type { InternalGrant, InternalGrantSource, NewSessionRecord, SessionRecord, SessionStore } from "./session.js";
import type { Role } from "../ops/index.js";

export interface QueryResult<Row> { readonly rows: readonly Row[]; readonly rowCount?: number | null }
export interface SqlClient { query<Row extends Record<string, unknown> = Record<string, unknown>>(text: string, values?: readonly unknown[]): Promise<QueryResult<Row>> }

interface SessionRow extends Record<string, unknown> {
  id: string;
  session_hash: string;
  csrf_hash: string;
  user_id: string;
  grant_version: string | number;
  issued_at_ms: string | number;
  idle_expires_at_ms: string | number;
  absolute_expires_at_ms: string | number;
  revoked_at_ms: string | number | null;
  rotated_at_ms: string | number | null;
}

function sessionFromRow(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    sessionHash: row.session_hash,
    csrfHash: row.csrf_hash,
    userId: row.user_id,
    grantVersion: Number(row.grant_version),
    issuedAtMs: Number(row.issued_at_ms),
    idleExpiresAtMs: Number(row.idle_expires_at_ms),
    absoluteExpiresAtMs: Number(row.absolute_expires_at_ms),
    revokedAtMs: row.revoked_at_ms === null ? null : Number(row.revoked_at_ms),
    rotatedAtMs: row.rotated_at_ms === null ? null : Number(row.rotated_at_ms),
  };
}

export class PostgresSessionStore implements SessionStore {
  constructor(private readonly sql: SqlClient) {}

  async insert(record: NewSessionRecord): Promise<void> {
    await this.sql.query(
      `INSERT INTO auth_sessions(id,session_hash,csrf_hash,user_id,grant_version,issued_at,idle_expires_at,absolute_expires_at)
       VALUES($1,$2,$3,$4,$5,to_timestamp($6/1000.0),to_timestamp($7/1000.0),to_timestamp($8/1000.0))`,
      [record.id, record.sessionHash, record.csrfHash, record.userId, record.grantVersion, record.issuedAtMs, record.idleExpiresAtMs, record.absoluteExpiresAtMs],
    );
  }

  async findBySessionHash(sessionHash: string): Promise<SessionRecord | null> {
    const result = await this.sql.query<SessionRow>(
      `SELECT id,session_hash,csrf_hash,user_id,grant_version,
              extract(epoch from issued_at)*1000 AS issued_at_ms,
              extract(epoch from idle_expires_at)*1000 AS idle_expires_at_ms,
              extract(epoch from absolute_expires_at)*1000 AS absolute_expires_at_ms,
              extract(epoch from revoked_at)*1000 AS revoked_at_ms,
              extract(epoch from rotated_at)*1000 AS rotated_at_ms
         FROM auth_sessions WHERE session_hash=$1`,
      [sessionHash],
    );
    const row = result.rows[0];
    return row ? sessionFromRow(row) : null;
  }

  async confirmActive(id: string, grantVersion: number, nowMs: number, idleExpiresAtMs: number): Promise<boolean> {
    const result = await this.sql.query(
      `UPDATE auth_sessions
          SET idle_expires_at=LEAST(to_timestamp($4/1000.0),absolute_expires_at)
        WHERE id=$1 AND grant_version=$2
          AND revoked_at IS NULL AND rotated_at IS NULL
          AND idle_expires_at>to_timestamp($3/1000.0)
          AND absolute_expires_at>to_timestamp($3/1000.0)`,
      [id, grantVersion, nowMs, idleExpiresAtMs],
    );
    return result.rowCount === 1;
  }

  async consumeForRotation(sessionHash: string, nowMs: number): Promise<SessionRecord | null> {
    const result = await this.sql.query<SessionRow>(
      `UPDATE auth_sessions
          SET rotated_at=to_timestamp($2/1000.0)
        WHERE session_hash=$1 AND revoked_at IS NULL AND rotated_at IS NULL
          AND idle_expires_at>to_timestamp($2/1000.0)
          AND absolute_expires_at>to_timestamp($2/1000.0)
      RETURNING id,session_hash,csrf_hash,user_id,grant_version,
                extract(epoch from issued_at)*1000 AS issued_at_ms,
                extract(epoch from idle_expires_at)*1000 AS idle_expires_at_ms,
                extract(epoch from absolute_expires_at)*1000 AS absolute_expires_at_ms,
                extract(epoch from revoked_at)*1000 AS revoked_at_ms,
                NULL::bigint AS rotated_at_ms`,
      [sessionHash, nowMs],
    );
    const row = result.rows[0];
    return row ? sessionFromRow(row) : null;
  }

  async revoke(id: string, revokedAtMs: number, rotated: boolean): Promise<void> {
    const column = rotated ? "rotated_at" : "revoked_at";
    await this.sql.query(`UPDATE auth_sessions SET ${column}=COALESCE(${column},to_timestamp($2/1000.0)) WHERE id=$1`, [id, revokedAtMs]);
  }

  async revokeForUser(userId: string, revokedAtMs: number): Promise<void> {
    await this.sql.query("UPDATE auth_sessions SET revoked_at=COALESCE(revoked_at,to_timestamp($2/1000.0)) WHERE user_id=$1", [userId, revokedAtMs]);
  }
}

interface OidcRow extends Record<string, unknown> {
  id: string;
  state_hash: string;
  nonce_hash: string;
  code_verifier: string;
  issuer: string;
  redirect_uri: string;
  return_to: string;
  expires_at_ms: string | number;
  consumed_at_ms: string | number | null;
}

export class PostgresOidcTransactionStore implements OidcTransactionStore {
  constructor(private readonly sql: SqlClient) {}

  async insert(record: OidcTransaction): Promise<void> {
    await this.sql.query(
      `INSERT INTO oidc_login_transactions(id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,expires_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,to_timestamp($8/1000.0))`,
      [record.id, record.stateHash, record.nonceHash, record.codeVerifier, record.issuer, record.redirectUri, record.returnTo, record.expiresAtMs],
    );
  }

  async consumeByStateHash(stateHash: string, nowMs: number): Promise<OidcTransaction | null> {
    const result = await this.sql.query<OidcRow>(
      `UPDATE oidc_login_transactions SET consumed_at=to_timestamp($2/1000.0)
        WHERE state_hash=$1 AND consumed_at IS NULL AND expires_at>to_timestamp($2/1000.0)
        RETURNING id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,
                  extract(epoch from expires_at)*1000 AS expires_at_ms,
                  NULL::bigint AS consumed_at_ms`,
      [stateHash, nowMs],
    );
    const row = result.rows[0];
    return row ? {
      id: row.id,
      stateHash: row.state_hash,
      nonceHash: row.nonce_hash,
      codeVerifier: row.code_verifier,
      issuer: row.issuer,
      redirectUri: row.redirect_uri,
      returnTo: row.return_to,
      expiresAtMs: Number(row.expires_at_ms),
      consumedAtMs: row.consumed_at_ms === null ? null : Number(row.consumed_at_ms),
    } : null;
  }
}

interface GrantRow extends Record<string, unknown> { version: string | number; roles: unknown }

export class PostgresInternalGrantSource implements InternalGrantSource {
  constructor(private readonly sql: SqlClient) {}

  async load(userId: string): Promise<InternalGrant> {
    const result = await this.sql.query<GrantRow>(
      `SELECT grant_version AS version, roles
         FROM internal_role_grants
        WHERE user_id=$1`,
      [userId],
    );
    const row = result.rows[0];
    const roles = row?.roles;
    if (!row || !Array.isArray(roles) || !roles.every((role): role is Role => role === "USER" || role === "MODERATOR" || role === "AUDITOR")) {
      throw new Error("Internal grant record is missing or malformed");
    }
    return { version: Number(row.version), roles: Object.freeze([...roles]) };
  }
}

export const REQUIRED_AUTH_SCHEMA = Object.freeze([
  "auth_sessions",
  "oidc_login_transactions",
  "internal_role_grants",
] as const);

export interface Tf04MigrationReadiness {
  readonly missingTables: readonly string[];
  readonly missingApplicationUpdateGrants: readonly string[];
  readonly ready: boolean;
}

export function inspectTf04MigrationReadiness(sql: string): Tf04MigrationReadiness {
  const missingTables = REQUIRED_AUTH_SCHEMA.filter((table) => !new RegExp(`CREATE\\s+TABLE\\s+${table}\\b`, "iu").test(sql));
  const mutableTables = ["feedback", "reports"] as const;
  const missingApplicationUpdateGrants = mutableTables.filter((table) => {
    const explicit = new RegExp(`GRANT\\s+UPDATE(?:\\s*\\([^)]*\\))?\\s+ON\\s+(?:[^;]*,)?${table}(?:[,;\\s])`, "iu").test(sql);
    const all = /GRANT\s+(?:ALL|ALL\s+PRIVILEGES)\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+TO\s+furniture_app/iu.test(sql);
    return !explicit && !all;
  });
  return Object.freeze({ missingTables, missingApplicationUpdateGrants, ready: missingTables.length === 0 && missingApplicationUpdateGrants.length === 0 });
}
