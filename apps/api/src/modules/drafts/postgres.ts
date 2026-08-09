import { Tf03ApiError } from "./model.js";

export interface SqlResult<Row = unknown> { readonly rows: readonly Row[]; readonly rowCount: number }
export interface SqlExecutor { query<Row = unknown>(text: string, parameters?: readonly unknown[]): Promise<SqlResult<Row>> }
export interface PostgresTransactionProvider { transaction<Result>(operation: (executor: SqlExecutor) => Promise<Result>): Promise<Result> }

export const DRAFT_SQL = Object.freeze({
  insert: `INSERT INTO drafts(id,owner_id,state,revision,snapshot_schema_version,document,validation_summary,created_at,updated_at)
VALUES($1,$2,'ACTIVE',0,1,$3::jsonb,$4::jsonb,$5,$5)`,
  replace: `UPDATE drafts SET revision=revision+1,document=$4::jsonb,validation_summary=$5::jsonb,updated_at=$6
WHERE id=$1 AND owner_id=$2 AND state='ACTIVE' AND revision=$3 RETURNING *`,
  publishLock: `SELECT * FROM drafts WHERE id=$1 AND owner_id=$2 FOR UPDATE`,
  listSnapshot: `WITH created AS (
 INSERT INTO draft_list_snapshots(id,owner_id,state_filter,expires_at) VALUES($1,$2,$3,$4) RETURNING id
) INSERT INTO draft_list_snapshot_members(list_snapshot_id,draft_id,sort_updated_at,sort_id)
SELECT created.id,d.id,d.updated_at,d.id FROM created CROSS JOIN drafts d
WHERE d.owner_id=$2 AND d.state=$3 ORDER BY d.updated_at DESC,d.id DESC`,
  listPage: `SELECT m.draft_id,m.sort_updated_at,d.state,d.revision,d.created_at,d.updated_at,d.validation_summary,
 CASE WHEN d.state='ACTIVE' THEN jsonb_build_object('room',d.document->'geometry','furnitureCount',jsonb_array_length(d.document->'furniture'),'structureCount',jsonb_array_length(d.document->'structures')) END active_summary,
 p.id post_id,p.title,p.created_at published_at
FROM draft_list_snapshot_members m JOIN draft_list_snapshots l ON l.id=m.list_snapshot_id JOIN drafts d ON d.id=m.draft_id LEFT JOIN posts p ON p.id=d.published_post_id
WHERE m.list_snapshot_id=$1 AND l.owner_id=$2 AND l.state_filter=$3 AND l.expires_at>clock_timestamp()
 AND ($4::timestamptz IS NULL OR (m.sort_updated_at,m.sort_id)<($4,$5::uuid))
ORDER BY m.sort_updated_at DESC,m.sort_id DESC LIMIT $6`,
  insertSnapshot: `INSERT INTO layout_snapshots(id,snapshot_schema_version,geometry,geometry_hash,created_by,created_at) VALUES($1,1,$2::jsonb,$3,$4,$5)`,
  insertWall: `INSERT INTO snapshot_walls(snapshot_id,snapshot_wall_id,side,length_mm) VALUES($1,$2,$3,$4)`,
  insertStructure: `INSERT INTO snapshot_structures(snapshot_id,snapshot_structure_id,snapshot_wall_id,kind,offset_mm,width_mm,keep_clear_depth_mm) VALUES($1,$2,$3,$4,$5,$6,800)`,
  insertFurniture: `INSERT INTO snapshot_furniture(snapshot_id,snapshot_furniture_id,name,note,width_mm,depth_mm) VALUES($1,$2,$3,$4,$5,$6)`,
  insertPlacement: `INSERT INTO snapshot_placements(snapshot_id,snapshot_furniture_id,x_mm,y_mm,rotation) VALUES($1,$2,$3,$4,$5)`,
  insertPost: `INSERT INTO posts(id,owner_id,layout_snapshot_id,source_draft_id,title,description,public_disclosure_policy_version,public_disclosure_acknowledged_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)`,
  terminalDraft: `UPDATE drafts SET state='PUBLISHED',published_post_id=$3,published_at=$4,updated_at=$4 WHERE id=$1 AND owner_id=$2 AND state='ACTIVE' RETURNING id`,
  insertIdempotency: `INSERT INTO idempotency_records(id,scope_id,operation,key,request_hash,result_status,result_code,resource_id,created_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$9+interval '24 hours')`,
  insertPublishAudit: `INSERT INTO audit_events(id,action,actor_type,actor_id,target_post_id,request_id,idempotency_record_id,metadata,occurred_at,policy_version) VALUES($1,'DRAFT_PUBLISHED','USER',$2,$3,$4,$5,$6::jsonb,$7,1)`,
});

function postgresCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as { readonly code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/** Retries SQLSTATE 40001/40P01 at most twice, never an unbounded transaction. */
export async function withPostgresTransactionRetry<Result>(provider: PostgresTransactionProvider, operation: (executor: SqlExecutor) => Promise<Result>, onRetry: (attempt: number, code: string) => void = () => undefined): Promise<Result> {
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    try {
      return await provider.transaction(operation);
    } catch (error) {
      const code = postgresCode(error);
      if ((code === "40001" || code === "40P01") && attempt < 2) {
        onRetry(attempt + 1, code);
        continue;
      }
      if (code === "40001") throw new Tf03ApiError(409, "WRITE_CONFLICT", "다른 변경이 먼저 반영되었습니다.");
      if (code === "40P01" || code?.startsWith("08")) throw new Tf03ApiError(503, "DATABASE_TEMPORARILY_UNAVAILABLE", "일시적으로 요청을 처리할 수 없습니다.");
      throw error;
    }
  }
  throw new Error("unreachable retry state");
}

