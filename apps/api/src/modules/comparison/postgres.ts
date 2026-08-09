export const COMPARISON_SQL = Object.freeze({
  readModel: `SELECT sf.snapshot_furniture_id,sf.name,sf.width_mm,sf.depth_mm,sp.x_mm original_x,sp.y_mm original_y,sp.rotation original_rotation,pp.x_mm proposal_x,pp.y_mm proposal_y,pp.rotation proposal_rotation
FROM proposals p JOIN feedback f ON f.id=p.feedback_id AND f.post_id=p.post_id
JOIN posts po ON po.id=p.post_id AND po.layout_snapshot_id=p.base_layout_snapshot_id
JOIN snapshot_furniture sf ON sf.snapshot_id=p.base_layout_snapshot_id
JOIN snapshot_placements sp ON sp.snapshot_id=sf.snapshot_id AND sp.snapshot_furniture_id=sf.snapshot_furniture_id
JOIN proposal_placements pp ON pp.proposal_id=p.id AND pp.base_layout_snapshot_id=sf.snapshot_id AND pp.snapshot_furniture_id=sf.snapshot_furniture_id
WHERE p.post_id=$1 AND p.id=$2
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_post_id=po.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_post_id=po.id)
 AND NOT EXISTS(SELECT 1 FROM author_withdrawals w WHERE w.target_proposal_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM moderation_takedowns t WHERE t.target_proposal_id=p.id)
ORDER BY sf.snapshot_furniture_id`,
  integrityCounts: `SELECT (SELECT count(*) FROM snapshot_furniture WHERE snapshot_id=p.base_layout_snapshot_id) expected_count,(SELECT count(*) FROM proposal_placements WHERE proposal_id=p.id) actual_count FROM proposals p WHERE p.post_id=$1 AND p.id=$2`,
});

