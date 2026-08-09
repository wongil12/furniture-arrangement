import { Pool } from "pg";
import { GenericContainer, Wait } from "testcontainers";
import { discoverMigrations } from "./migration-policy.js";
import { applyMigrations } from "./migrate.js";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const APPROVED_POSTGRES_IMAGE = /^postgres:18\.4-bookworm@sha256:[0-9a-f]{64}$/u;

export async function approvedPostgresImage(): Promise<string> {
  const composePath = process.env.TF02_REPOSITORY_ROOT
    ? resolve(process.env.TF02_REPOSITORY_ROOT, "infra/compose/compose.yml")
    : fileURLToPath(new URL("../../../../infra/compose/compose.yml", import.meta.url));
  const compose = await readFile(composePath, "utf8");
  const image = /^\s+image:\s+(postgres:[^\s]+)$/mu.exec(compose)?.[1];
  if (!image || !APPROVED_POSTGRES_IMAGE.test(image)) throw new Error("Approved digest-pinned PostgreSQL 18.4 image is missing from Compose");
  return image;
}

async function expectRejected(operation: () => Promise<unknown>, pattern: RegExp): Promise<void> {
  try {
    await operation();
  } catch (error) {
    if (pattern.test(String(error))) return;
    throw error;
  }
  throw new Error(`Expected PostgreSQL rejection matching ${pattern}`);
}

export async function verifyPostgresContract(): Promise<void> {
  const image = await approvedPostgresImage();
  console.log(`TF02_POSTGRES_IMAGE=${image}`);
  const container = await new GenericContainer(image)
    .withEnvironment({ POSTGRES_DB: "furniture", POSTGRES_USER: "postgres", POSTGRES_PASSWORD: "postgres" })
    .withLabels({ "io.furniture-arrangement.contract": "tf02" })
    .withExposedPorts(5432)
    .withWaitStrategy(Wait.forLogMessage(/database system is ready to accept connections/))
    .start();
  const pool = new Pool({ host: container.getHost(), port: container.getMappedPort(5432), database: "furniture", user: "postgres", password: "postgres" });
  try {
    const client = await pool.connect();
    try {
      const directory = process.env.TF02_REPOSITORY_ROOT
        ? resolve(process.env.TF02_REPOSITORY_ROOT, "infra/migrations")
        : fileURLToPath(new URL("../../../../infra/migrations/", import.meta.url));
      const migrations = await discoverMigrations(directory);
      if (migrations.map(({ id }) => id).join(",") !== "0001,0002,0003") throw new Error("TF-02-B migration sequence precondition failed");
      const baselineMigrations = migrations.slice(0, 2);
      const baselineApplied = await applyMigrations(client, baselineMigrations, { environment: "test" });
      if (baselineApplied.join(",") !== "0001,0002") throw new Error("TF-02 baseline migration invariant failed");
      await client.query("INSERT INTO user_principals(id) VALUES('00000000-0000-0000-0000-000000000001')");
      const remediationPrecondition = await client.query<{ principal_count: string; grant_table_absent: boolean }>(`SELECT
        (SELECT count(*)::text FROM user_principals) AS principal_count,
        to_regclass('public.internal_role_grants') IS NULL AS grant_table_absent`);
      if (remediationPrecondition.rows[0]?.principal_count !== "1" || !remediationPrecondition.rows[0]?.grant_table_absent) {
        throw new Error("TF-02-B existing-principal precondition failed");
      }
      const remediationApplied = await applyMigrations(client, migrations, { environment: "test" });
      if (remediationApplied.join(",") !== "0003") throw new Error("TF-02-B remediation migration invariant failed");
      const backfill = await client.query<{ user_id: string; grant_version: string; roles: string[]; row_count: string }>(`SELECT
        user_id::text,
        grant_version::text,
        roles,
        (SELECT count(*)::text FROM internal_role_grants WHERE user_id='00000000-0000-0000-0000-000000000001') AS row_count
        FROM internal_role_grants WHERE user_id='00000000-0000-0000-0000-000000000001'`);
      const backfilledGrant = backfill.rows[0];
      if (backfilledGrant?.user_id !== "00000000-0000-0000-0000-000000000001"
        || backfilledGrant.grant_version !== "0" || backfilledGrant.roles.join(",") !== "USER"
        || backfilledGrant.row_count !== "1") {
        throw new Error("Existing-principal default grant backfill invariant failed");
      }
      const triggers = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM pg_trigger WHERE NOT tgisinternal");
      if (Number(triggers.rows[0]?.count ?? 0) < 10) throw new Error("Expected TF-02 constraint triggers were not installed");
      await client.query("INSERT INTO user_principals(id) VALUES('00000000-0000-0000-0000-000000000002')");
      await expectRejected(
        () => client.query("INSERT INTO internal_role_grants(user_id,grant_version,roles) VALUES('00000000-0000-0000-0000-000000000002',1,ARRAY['USER','USER'])"),
        /check constraint/i,
      );
      await expectRejected(
        () => client.query("INSERT INTO internal_role_grants(user_id,grant_version,roles) VALUES('00000000-0000-0000-0000-000000000002',1,ARRAY['OWNER'])"),
        /check constraint/i,
      );
      await client.query("UPDATE internal_role_grants SET grant_version=1,updated_at=now() WHERE user_id='00000000-0000-0000-0000-000000000001'");
      await expectRejected(
        () => client.query(
          "INSERT INTO auth_sessions(id,session_hash,csrf_hash,user_id,grant_version,issued_at,idle_expires_at,absolute_expires_at) VALUES('invalid-session-hash','raw-session-token',$1,'00000000-0000-0000-0000-000000000001',1,now(),now()+interval '30 minutes',now()+interval '1 hour')",
          ["b".repeat(64)],
        ),
        /check constraint/i,
      );
      await expectRejected(
        () => client.query(
          "INSERT INTO oidc_login_transactions(id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,expires_at) VALUES('oidc-invalid-state','raw-state',$1,$2,'https://issuer.invalid','https://app.invalid/api/v1/auth/callback','/',now()+interval '5 minutes')",
          ["e".repeat(64), "A".repeat(43)],
        ),
        /check constraint/i,
      );
      await expectRejected(
        () => client.query(
          "INSERT INTO oidc_login_transactions(id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,expires_at) VALUES('oidc-invalid-return',$1,$2,$3,'https://issuer.invalid','https://app.invalid/api/v1/auth/callback','//cross-origin.invalid',now()+interval '5 minutes')",
          ["f".repeat(64), "1".repeat(64), "A".repeat(43)],
        ),
        /check constraint/i,
      );
      await client.query("INSERT INTO drafts(id,owner_id,document,validation_summary) VALUES('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001','{}','{}')");
      await client.query("INSERT INTO layout_snapshots(id,snapshot_schema_version,geometry,geometry_hash,created_by) VALUES('00000000-0000-0000-0000-000000000020',1,'{}',$1,'00000000-0000-0000-0000-000000000001')", ["a".repeat(64)]);
      await client.query("INSERT INTO snapshot_walls(snapshot_id,snapshot_wall_id,side,length_mm) VALUES('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000021','TOP',1000)");
      await client.query("INSERT INTO snapshot_furniture(snapshot_id,snapshot_furniture_id,name,width_mm,depth_mm) VALUES('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000022','chair',100,100)");
      await expectRejected(() => client.query("INSERT INTO snapshot_furniture(snapshot_id,snapshot_furniture_id,name,width_mm,depth_mm) VALUES('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000023','oversize-10001',10001,100)"), /check constraint/i);
      await expectRejected(() => client.query("INSERT INTO snapshot_furniture(snapshot_id,snapshot_furniture_id,name,width_mm,depth_mm) VALUES('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000024','oversize-15000',15000,100)"), /check constraint/i);
      await client.query("INSERT INTO snapshot_placements(snapshot_id,snapshot_furniture_id,x_mm,y_mm,rotation) VALUES('00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000022',0,0,0)");
      await client.query("INSERT INTO posts(id,owner_id,layout_snapshot_id,source_draft_id,title,description,public_disclosure_policy_version,public_disclosure_acknowledged_at) VALUES('00000000-0000-0000-0000-000000000030','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000020','00000000-0000-0000-0000-000000000010','room','',1,now())");
      await expectRejected(() => client.query("INSERT INTO audit_events(id,action,actor_type,request_id,policy_version) VALUES('00000000-0000-0000-0000-000000000040','CONTENT_TAKEN_DOWN','MODERATOR','request',1)"), /check constraint/i);
      await client.query("INSERT INTO audit_events(id,action,actor_type,target_post_id,reason_code,reason_note,request_id,policy_version) VALUES('00000000-0000-0000-0000-000000000041','AUTHOR_WITHDRAWN','USER','00000000-0000-0000-0000-000000000030','OTHER','restricted','request',1)");
      await client.query("BEGIN");
      try {
        await client.query("INSERT INTO feedback(id,post_id,author_id,kind,public_disclosure_policy_version,public_disclosure_acknowledged_at) VALUES('00000000-0000-0000-0000-000000000050','00000000-0000-0000-0000-000000000030','00000000-0000-0000-0000-000000000001','COMMENT',1,now())");
        await expectRejected(() => client.query("SET CONSTRAINTS ALL IMMEDIATE"), /feedback subtype invariant/i);
      } finally {
        await client.query("ROLLBACK");
      }
      await client.query("BEGIN");
      try {
        await client.query("INSERT INTO feedback(id,post_id,author_id,kind,public_disclosure_policy_version,public_disclosure_acknowledged_at) VALUES('00000000-0000-0000-0000-000000000051','00000000-0000-0000-0000-000000000030','00000000-0000-0000-0000-000000000001','COMMENT',1,now())");
        await client.query("INSERT INTO comments(id,feedback_id,body) VALUES('00000000-0000-0000-0000-000000000052','00000000-0000-0000-0000-000000000051','contract comment')");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      await client.query("INSERT INTO reports(id,reporter_user_id,target_post_id,reason_code) VALUES('00000000-0000-0000-0000-000000000060','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000030','SPAM')");
      await client.query("SET ROLE furniture_app");
      try {
        await client.query(
          "INSERT INTO auth_sessions(id,session_hash,csrf_hash,user_id,grant_version,issued_at,idle_expires_at,absolute_expires_at) VALUES('session-contract-1',$1,$2,'00000000-0000-0000-0000-000000000001',1,now(),now()+interval '30 minutes',now()+interval '1 hour')",
          ["2".repeat(64), "3".repeat(64)],
        );
        await client.query("UPDATE auth_sessions SET idle_expires_at=LEAST(now()+interval '45 minutes',absolute_expires_at),revoked_at=now() WHERE id='session-contract-1'");
        await expectRejected(() => client.query("UPDATE auth_sessions SET session_hash=$1 WHERE id='session-contract-1'", ["4".repeat(64)]), /permission denied/i);
        await client.query(
          "INSERT INTO oidc_login_transactions(id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,expires_at) VALUES('oidc-contract-1',$1,$2,$3,'https://issuer.invalid','https://app.invalid/api/v1/auth/callback','/posts/contract',now()+interval '5 minutes')",
          ["5".repeat(64), "6".repeat(64), "A".repeat(43)],
        );
        const consumed = await client.query("UPDATE oidc_login_transactions SET consumed_at=now() WHERE state_hash=$1 AND consumed_at IS NULL AND expires_at>now() RETURNING id", ["5".repeat(64)]);
        if (consumed.rowCount !== 1) throw new Error("OIDC one-time consume invariant failed");
        const replayed = await client.query("UPDATE oidc_login_transactions SET consumed_at=now() WHERE state_hash=$1 AND consumed_at IS NULL AND expires_at>now() RETURNING id", ["5".repeat(64)]);
        if (replayed.rowCount !== 0) throw new Error("OIDC transaction replay invariant failed");
        await expectRejected(() => client.query("UPDATE oidc_login_transactions SET state_hash=$1 WHERE id='oidc-contract-1'", ["7".repeat(64)]), /permission denied/i);
        const grant = await client.query<{ grant_version: string; roles: string[] }>("SELECT grant_version::text,roles FROM internal_role_grants WHERE user_id='00000000-0000-0000-0000-000000000001'");
        if (grant.rows[0]?.grant_version !== "1" || grant.rows[0]?.roles.join(",") !== "USER") throw new Error("Internal grant read invariant failed");
        await expectRejected(() => client.query("UPDATE internal_role_grants SET roles=ARRAY['USER','MODERATOR'],grant_version=2 WHERE user_id='00000000-0000-0000-0000-000000000001'"), /permission denied/i);
        const defaultGrant = await client.query<{ grant_version: string; roles: string[] }>("INSERT INTO internal_role_grants(user_id) VALUES('00000000-0000-0000-0000-000000000002') RETURNING grant_version::text,roles");
        if (defaultGrant.rows[0]?.grant_version !== "0" || defaultGrant.rows[0]?.roles.join(",") !== "USER") throw new Error("Default USER grant bootstrap invariant failed");
        await expectRejected(() => client.query("INSERT INTO internal_role_grants(user_id) VALUES('00000000-0000-0000-0000-000000000002')"), /duplicate key|unique constraint/i);
        await expectRejected(() => client.query("INSERT INTO internal_role_grants(user_id,grant_version,roles) VALUES('00000000-0000-0000-0000-000000000002',2,ARRAY['USER','MODERATOR'])"), /permission denied/i);
        const feedbackUpdate = await client.query("UPDATE feedback SET reception_status='PLANNED',status_revision=status_revision+1,status_changed_at=now(),status_changed_by='00000000-0000-0000-0000-000000000001' WHERE id='00000000-0000-0000-0000-000000000051'");
        if (feedbackUpdate.rowCount !== 1) throw new Error("Feedback status UPDATE grant invariant failed");
        await expectRejected(() => client.query("UPDATE feedback SET kind='PROPOSAL' WHERE id='00000000-0000-0000-0000-000000000051'"), /permission denied/i);
        const reportUpdate = await client.query("UPDATE reports SET status='REVIEWING',revision=revision+1,assigned_moderator_id='00000000-0000-0000-0000-000000000001',status_changed_at=now() WHERE id='00000000-0000-0000-0000-000000000060'");
        if (reportUpdate.rowCount !== 1) throw new Error("Report status UPDATE grant invariant failed");
        await expectRejected(() => client.query("UPDATE reports SET reason_code='OTHER' WHERE id='00000000-0000-0000-0000-000000000060'"), /permission denied/i);
        await expectRejected(() => client.query("UPDATE layout_snapshots SET geometry='{}' WHERE id='00000000-0000-0000-0000-000000000020'"), /permission denied|append-only/i);
        await expectRejected(() => client.query("UPDATE audit_events SET reason_code='OTHER' WHERE id='00000000-0000-0000-0000-000000000041'"), /permission denied|append-only/i);
        await expectRejected(() => client.query("SELECT reason_note FROM audit_events"), /permission denied/i);
        await expectRejected(() => client.query("INSERT INTO schema_migrations(id,file_name,checksum,ddl_transaction) VALUES('9999','forged.sql',$1,'on')", ["f".repeat(64)]), /permission denied/i);
      } finally {
        await client.query("RESET ROLE");
      }
      const replayApplied = await applyMigrations(client, migrations, { environment: "test" });
      if (replayApplied.length !== 0) throw new Error("Full migration replay invariant failed");
      const privileges = await client.query<{
        app_feedback_status_update: boolean;
        app_feedback_kind_update: boolean;
        app_feedback_table_update: boolean;
        app_report_status_update: boolean;
        app_report_reason_update: boolean;
        app_audit_reason_select: boolean;
        app_auth_hash_update: boolean;
        app_oidc_state_update: boolean;
        app_grant_select: boolean;
        app_grant_table_insert: boolean;
        app_grant_user_insert: boolean;
        app_grant_roles_insert: boolean;
        app_grant_update: boolean;
        auditor_auth_select: boolean;
      }>(`SELECT
        has_column_privilege('furniture_app','feedback','reception_status','UPDATE') AS app_feedback_status_update,
        has_column_privilege('furniture_app','feedback','kind','UPDATE') AS app_feedback_kind_update,
        has_table_privilege('furniture_app','feedback','UPDATE') AS app_feedback_table_update,
        has_column_privilege('furniture_app','reports','status','UPDATE') AS app_report_status_update,
        has_column_privilege('furniture_app','reports','reason_code','UPDATE') AS app_report_reason_update,
        has_column_privilege('furniture_app','audit_events','reason_note','SELECT') AS app_audit_reason_select,
        has_column_privilege('furniture_app','auth_sessions','session_hash','UPDATE') AS app_auth_hash_update,
        has_column_privilege('furniture_app','oidc_login_transactions','state_hash','UPDATE') AS app_oidc_state_update,
        has_table_privilege('furniture_app','internal_role_grants','SELECT') AS app_grant_select,
        has_table_privilege('furniture_app','internal_role_grants','INSERT') AS app_grant_table_insert,
        has_column_privilege('furniture_app','internal_role_grants','user_id','INSERT') AS app_grant_user_insert,
        has_column_privilege('furniture_app','internal_role_grants','roles','INSERT') AS app_grant_roles_insert,
        has_table_privilege('furniture_app','internal_role_grants','UPDATE') AS app_grant_update,
        has_table_privilege('furniture_auditor','auth_sessions','SELECT') AS auditor_auth_select`);
      const privilege = privileges.rows[0];
      if (!privilege?.app_feedback_status_update || privilege.app_feedback_kind_update || privilege.app_feedback_table_update
        || !privilege.app_report_status_update || privilege.app_report_reason_update || privilege.app_audit_reason_select
        || privilege.app_auth_hash_update || privilege.app_oidc_state_update || !privilege.app_grant_select
        || privilege.app_grant_table_insert || !privilege.app_grant_user_insert || privilege.app_grant_roles_insert
        || privilege.app_grant_update || privilege.auditor_auth_select) {
        throw new Error("Least-privilege catalog invariant failed");
      }
      await client.query("SET ROLE furniture_auditor");
      try {
        const restricted = await client.query<{ reason_note: string }>("SELECT reason_note FROM audit_events WHERE id='00000000-0000-0000-0000-000000000041'");
        if (restricted.rows[0]?.reason_note !== "restricted") throw new Error("Auditor restricted projection invariant failed");
        await expectRejected(() => client.query("SELECT session_hash FROM auth_sessions"), /permission denied/i);
      } finally {
        await client.query("RESET ROLE");
      }
      console.log(`TF02_POSTGRES_CONTRACT_OK baseline=${baselineApplied.length} remediation=${remediationApplied.length} replay=${replayApplied.length} triggers=${triggers.rows[0]?.count ?? "0"}`);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
    await container.stop();
  }
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) await verifyPostgresContract();
