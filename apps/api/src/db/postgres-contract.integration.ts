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
      const first = await applyMigrations(client, migrations, { environment: "test" });
      const second = await applyMigrations(client, migrations, { environment: "test" });
      if (first.length !== migrations.length || second.length !== 0) throw new Error("Migration replay invariant failed");
      const triggers = await client.query<{ count: string }>("SELECT count(*)::text AS count FROM pg_trigger WHERE NOT tgisinternal");
      if (Number(triggers.rows[0]?.count ?? 0) < 10) throw new Error("Expected TF-02 constraint triggers were not installed");
      await client.query("INSERT INTO user_principals(id) VALUES('00000000-0000-0000-0000-000000000001')");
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
      await client.query("SET ROLE furniture_app");
      try {
        await expectRejected(() => client.query("UPDATE layout_snapshots SET geometry='{}' WHERE id='00000000-0000-0000-0000-000000000020'"), /permission denied|append-only/i);
        await expectRejected(() => client.query("SELECT reason_note FROM audit_events"), /permission denied/i);
        await expectRejected(() => client.query("INSERT INTO schema_migrations(id,file_name,checksum,ddl_transaction) VALUES('9999','forged.sql',$1,'on')", ["f".repeat(64)]), /permission denied/i);
      } finally {
        await client.query("RESET ROLE");
      }
      await client.query("SET ROLE furniture_auditor");
      try {
        const restricted = await client.query<{ reason_note: string }>("SELECT reason_note FROM audit_events WHERE id='00000000-0000-0000-0000-000000000041'");
        if (restricted.rows[0]?.reason_note !== "restricted") throw new Error("Auditor restricted projection invariant failed");
      } finally {
        await client.query("RESET ROLE");
      }
      console.log(`TF02_POSTGRES_CONTRACT_OK migrations=${first.length} replay=${second.length} triggers=${triggers.rows[0]?.count ?? "0"}`);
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
