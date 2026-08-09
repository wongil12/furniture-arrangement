export const PROPOSAL_SQL = Object.freeze({
  lockBase: `SELECT p.id,p.layout_snapshot_id FROM posts p WHERE p.id=$1 AND p.layout_snapshot_id=$2
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.id) FOR KEY SHARE`,
  exactSet: `SELECT sf.snapshot_furniture_id FROM snapshot_furniture sf WHERE sf.snapshot_id=$1 ORDER BY sf.snapshot_furniture_id`,
  insertProposal: `INSERT INTO proposals(id,feedback_id,post_id,base_layout_snapshot_id,description,created_at) VALUES($1,$2,$3,$4,$5,$6)`,
  insertPlacement: `INSERT INTO proposal_placements(proposal_id,base_layout_snapshot_id,snapshot_furniture_id,x_mm,y_mm,rotation) VALUES($1,$2,$3,$4,$5,$6)`,
  listLiveKeyset: `SELECT p.id,p.description,p.base_layout_snapshot_id,p.created_at,f.id feedback_id,f.author_id,f.reception_status,f.status_revision,f.status_changed_at,f.status_changed_by
FROM feedback f JOIN proposals p ON p.feedback_id=f.id AND p.post_id=f.post_id
WHERE f.post_id=$1 AND f.kind='PROPOSAL' AND ($2::text IS NULL OR f.reception_status=$2)
 AND ($3::timestamptz IS NULL OR (f.created_at,p.id)>($3,$4::uuid))
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals pw WHERE pw.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns pt WHERE pt.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_proposal_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_proposal_id=p.id)
ORDER BY f.created_at ASC,p.id ASC LIMIT $5`,
  detail: `SELECT p.*,f.reception_status,f.status_revision,f.status_changed_at,f.status_changed_by,f.created_at feedback_created_at
FROM proposals p JOIN feedback f ON f.id=p.feedback_id AND f.post_id=p.post_id
WHERE p.post_id=$1 AND p.id=$2
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals pw WHERE pw.target_post_id=p.post_id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns pt WHERE pt.target_post_id=p.post_id)
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_proposal_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_proposal_id=p.id)`,
});
