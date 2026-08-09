export const PUBLIC_POST_SQL = Object.freeze({
  detail: `SELECT p.id,p.title,p.description,p.owner_id,p.created_at,s.id snapshot_id,s.snapshot_schema_version,s.geometry,s.geometry_hash
FROM posts p JOIN layout_snapshots s ON s.id=p.layout_snapshot_id
WHERE p.id=$1
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.id)`,
  snapshotWalls: `SELECT snapshot_wall_id,side,length_mm FROM snapshot_walls WHERE snapshot_id=$1 ORDER BY side,snapshot_wall_id`,
  snapshotStructures: `SELECT snapshot_structure_id,snapshot_wall_id,kind,offset_mm,width_mm,keep_clear_depth_mm FROM snapshot_structures WHERE snapshot_id=$1 ORDER BY snapshot_structure_id`,
  snapshotFurniture: `SELECT sf.snapshot_furniture_id,sf.name,sf.note,sf.width_mm,sf.depth_mm,sp.x_mm,sp.y_mm,sp.rotation FROM snapshot_furniture sf JOIN snapshot_placements sp ON sp.snapshot_id=sf.snapshot_id AND sp.snapshot_furniture_id=sf.snapshot_furniture_id WHERE sf.snapshot_id=$1 ORDER BY sf.snapshot_furniture_id`,
  counts: `SELECT f.reception_status,count(*)::bigint count FROM feedback f
WHERE f.post_id=$1
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals pw WHERE pw.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns pt WHERE pt.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM comments c JOIN author_withdrawals w ON w.target_comment_id=c.id WHERE c.feedback_id=f.id)
 AND NOT EXISTS(SELECT 1 FROM proposals p JOIN author_withdrawals w ON w.target_proposal_id=p.id WHERE p.feedback_id=f.id)
 AND NOT EXISTS(SELECT 1 FROM comments c JOIN moderation_takedowns t ON t.target_comment_id=c.id WHERE c.feedback_id=f.id)
 AND NOT EXISTS(SELECT 1 FROM proposals p JOIN moderation_takedowns t ON t.target_proposal_id=p.id WHERE p.feedback_id=f.id)
GROUP BY f.reception_status`,
  commentsLiveKeyset: `SELECT c.id,c.body,f.id feedback_id,f.author_id,f.reception_status,f.status_revision,f.status_changed_at,f.status_changed_by,f.created_at
FROM feedback f JOIN comments c ON c.feedback_id=f.id
WHERE f.post_id=$1 AND f.kind='COMMENT' AND ($2::text IS NULL OR f.reception_status=$2)
 AND ($3::timestamptz IS NULL OR (f.created_at,c.id)>($3,$4::uuid))
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals pw WHERE pw.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns pt WHERE pt.target_post_id=f.post_id)
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_comment_id=c.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_comment_id=c.id)
ORDER BY f.created_at ASC,c.id ASC LIMIT $5`,
  insertFeedback: `INSERT INTO feedback(id,post_id,author_id,kind,reception_status,status_revision,status_changed_at,status_changed_by,public_disclosure_policy_version,public_disclosure_acknowledged_at,created_at) VALUES($1,$2,$3,$4,'OPEN',0,$5,NULL,$6,$5,$5)`,
  insertComment: `INSERT INTO comments(id,feedback_id,body) VALUES($1,$2,$3)`,
  lockPublicPost: `SELECT p.id,p.layout_snapshot_id FROM posts p WHERE p.id=$1
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=p.id) FOR KEY SHARE`,
});
