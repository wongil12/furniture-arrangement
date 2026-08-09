-- ddl-transaction: on
CREATE FUNCTION deny_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only/immutable', TG_TABLE_NAME USING ERRCODE='55000'; END $$;
DO $$ DECLARE table_name text; BEGIN
  FOREACH table_name IN ARRAY ARRAY['layout_snapshots','snapshot_walls','snapshot_structures','snapshot_furniture','snapshot_placements','proposal_placements','feedback_status_events','report_status_events','audit_events'] LOOP
    EXECUTE format('CREATE TRIGGER %I_immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION deny_mutation()', table_name, table_name);
  END LOOP;
END $$;

CREATE FUNCTION check_feedback_subtype() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE checked_feedback_id uuid; feedback_row feedback; comment_count integer; proposal_count integer;
BEGIN
  IF TG_TABLE_NAME='feedback' THEN
    checked_feedback_id := CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END;
  ELSE
    checked_feedback_id := CASE WHEN TG_OP='DELETE' THEN OLD.feedback_id ELSE NEW.feedback_id END;
  END IF;
  SELECT * INTO feedback_row FROM feedback WHERE id=checked_feedback_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) INTO comment_count FROM comments WHERE feedback_id=feedback_row.id;
  SELECT count(*) INTO proposal_count FROM proposals WHERE feedback_id=feedback_row.id;
  IF (feedback_row.kind='COMMENT' AND (comment_count<>1 OR proposal_count<>0)) OR (feedback_row.kind='PROPOSAL' AND (comment_count<>0 OR proposal_count<>1)) THEN RAISE EXCEPTION 'feedback subtype invariant' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER feedback_subtype_from_feedback AFTER INSERT OR UPDATE ON feedback DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_feedback_subtype();
CREATE CONSTRAINT TRIGGER feedback_subtype_from_comment AFTER INSERT OR UPDATE OR DELETE ON comments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_feedback_subtype();
CREATE CONSTRAINT TRIGGER feedback_subtype_from_proposal AFTER INSERT OR UPDATE OR DELETE ON proposals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_feedback_subtype();

CREATE FUNCTION check_proposal_placement_set() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE checked_proposal_id uuid; proposal_row proposals; expected_count integer; actual_count integer;
BEGIN
  IF TG_TABLE_NAME='proposals' THEN
    checked_proposal_id := CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END;
  ELSE
    checked_proposal_id := CASE WHEN TG_OP='DELETE' THEN OLD.proposal_id ELSE NEW.proposal_id END;
  END IF;
  SELECT * INTO proposal_row FROM proposals WHERE id=checked_proposal_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) INTO expected_count FROM snapshot_furniture WHERE snapshot_id=proposal_row.base_layout_snapshot_id;
  SELECT count(*) INTO actual_count FROM proposal_placements WHERE proposal_id=proposal_row.id;
  IF actual_count<>expected_count THEN RAISE EXCEPTION 'proposal placement set must exactly cover base snapshot furniture' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER proposal_placement_set_from_proposal AFTER INSERT OR UPDATE ON proposals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_proposal_placement_set();
CREATE CONSTRAINT TRIGGER proposal_placement_set_from_placement AFTER INSERT OR UPDATE OR DELETE ON proposal_placements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_proposal_placement_set();

CREATE FUNCTION check_actioned_report() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE audit_row audit_events;
BEGIN
  IF NEW.status='ACTIONED' THEN
    SELECT * INTO audit_row FROM audit_events WHERE id=NEW.linked_takedown_audit_id;
    IF NOT FOUND OR audit_row.action<>'CONTENT_TAKEN_DOWN' OR ROW(audit_row.target_post_id,audit_row.target_comment_id,audit_row.target_proposal_id) IS DISTINCT FROM ROW(NEW.target_post_id,NEW.target_comment_id,NEW.target_proposal_id) THEN RAISE EXCEPTION 'ACTIONED audit target mismatch' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER reports_actioned_guard AFTER INSERT OR UPDATE ON reports DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_actioned_report();

CREATE FUNCTION check_takedown_audit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE audit_row audit_events;
BEGIN
  SELECT * INTO audit_row FROM audit_events WHERE id=NEW.audit_event_id;
  IF NOT FOUND OR audit_row.action<>'CONTENT_TAKEN_DOWN' OR ROW(audit_row.target_post_id,audit_row.target_comment_id,audit_row.target_proposal_id) IS DISTINCT FROM ROW(NEW.target_post_id,NEW.target_comment_id,NEW.target_proposal_id) THEN RAISE EXCEPTION 'takedown audit target mismatch' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER moderation_takedown_audit_guard AFTER INSERT OR UPDATE ON moderation_takedowns DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_takedown_audit();

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='furniture_app') THEN CREATE ROLE furniture_app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='furniture_auditor') THEN CREATE ROLE furniture_auditor NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO furniture_app,furniture_auditor;
GRANT SELECT,INSERT ON ALL TABLES IN SCHEMA public TO furniture_app;
REVOKE ALL ON schema_migrations FROM furniture_app,furniture_auditor;
REVOKE UPDATE,DELETE ON layout_snapshots,snapshot_walls,snapshot_structures,snapshot_furniture,snapshot_placements,proposal_placements,feedback_status_events,report_status_events,audit_events FROM furniture_app;
REVOKE SELECT ON audit_events,author_withdrawals FROM furniture_app;
GRANT SELECT(id,action,actor_type,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,request_id,idempotency_record_id,metadata,occurred_at,policy_version,retention_policy_version) ON audit_events TO furniture_app;
GRANT SELECT(id,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,occurred_at,request_id) ON author_withdrawals TO furniture_app;
GRANT SELECT(id,action,actor_type,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,reason_note,request_id,occurred_at,policy_version) ON audit_events TO furniture_auditor;
GRANT SELECT(id,actor_id,target_post_id,target_comment_id,target_proposal_id,reason_code,reason_note,occurred_at,request_id) ON author_withdrawals TO furniture_auditor;
