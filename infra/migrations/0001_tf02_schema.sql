-- ddl-transaction: on
CREATE TABLE user_principals (id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE drafts (
  id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES user_principals(id), state text NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE','PUBLISHED')),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0), snapshot_schema_version integer NOT NULL DEFAULT 1,
  document jsonb NOT NULL, validation_summary jsonb NOT NULL, published_post_id uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz,
  CHECK ((state='ACTIVE' AND published_post_id IS NULL AND published_at IS NULL) OR (state='PUBLISHED' AND published_post_id IS NOT NULL AND published_at IS NOT NULL))
);
CREATE INDEX drafts_owner_updated_idx ON drafts(owner_id, updated_at DESC, id DESC);
CREATE INDEX drafts_owner_state_updated_idx ON drafts(owner_id, state, updated_at DESC, id DESC);

CREATE TABLE layout_snapshots (
 id uuid PRIMARY KEY, snapshot_schema_version integer NOT NULL CHECK(snapshot_schema_version=1), geometry jsonb NOT NULL,
 geometry_hash text NOT NULL CHECK(geometry_hash ~ '^[0-9a-f]{64}$'), created_by uuid NOT NULL REFERENCES user_principals(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE snapshot_walls (snapshot_id uuid NOT NULL REFERENCES layout_snapshots(id), snapshot_wall_id uuid NOT NULL, side text NOT NULL CHECK(side IN ('TOP','RIGHT','BOTTOM','LEFT')), length_mm bigint NOT NULL CHECK(length_mm BETWEEN 1000 AND 20000), PRIMARY KEY(snapshot_id,snapshot_wall_id));
CREATE TABLE snapshot_structures (snapshot_id uuid NOT NULL, snapshot_structure_id uuid NOT NULL, snapshot_wall_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('DOOR','WINDOW')), offset_mm bigint NOT NULL CHECK(offset_mm>=0), width_mm bigint NOT NULL CHECK(width_mm>=100), keep_clear_depth_mm bigint NOT NULL DEFAULT 800 CHECK(keep_clear_depth_mm=800), PRIMARY KEY(snapshot_id,snapshot_structure_id), FOREIGN KEY(snapshot_id,snapshot_wall_id) REFERENCES snapshot_walls(snapshot_id,snapshot_wall_id));
CREATE TABLE snapshot_furniture (snapshot_id uuid NOT NULL REFERENCES layout_snapshots(id), snapshot_furniture_id uuid NOT NULL, name text NOT NULL, note text, width_mm bigint NOT NULL CHECK(width_mm BETWEEN 100 AND 10000), depth_mm bigint NOT NULL CHECK(depth_mm BETWEEN 100 AND 10000), PRIMARY KEY(snapshot_id,snapshot_furniture_id));
CREATE TABLE snapshot_placements (snapshot_id uuid NOT NULL, snapshot_furniture_id uuid NOT NULL, x_mm bigint NOT NULL, y_mm bigint NOT NULL, rotation smallint NOT NULL CHECK(rotation IN (0,90,180,270)), PRIMARY KEY(snapshot_id,snapshot_furniture_id), FOREIGN KEY(snapshot_id,snapshot_furniture_id) REFERENCES snapshot_furniture(snapshot_id,snapshot_furniture_id));

CREATE TABLE posts (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES user_principals(id), layout_snapshot_id uuid NOT NULL UNIQUE REFERENCES layout_snapshots(id), source_draft_id uuid NOT NULL UNIQUE REFERENCES drafts(id),
 title text NOT NULL, description text NOT NULL, public_disclosure_policy_version integer NOT NULL, public_disclosure_acknowledged_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,layout_snapshot_id)
);
ALTER TABLE drafts ADD CONSTRAINT drafts_published_post_fk FOREIGN KEY(published_post_id) REFERENCES posts(id) DEFERRABLE INITIALLY DEFERRED;
CREATE UNIQUE INDEX drafts_published_post_unique ON drafts(published_post_id) WHERE published_post_id IS NOT NULL;
CREATE INDEX posts_public_order_idx ON posts(created_at DESC,id DESC);

CREATE TABLE feedback (
 id uuid PRIMARY KEY, post_id uuid NOT NULL REFERENCES posts(id), author_id uuid NOT NULL REFERENCES user_principals(id), kind text NOT NULL CHECK(kind IN ('COMMENT','PROPOSAL')),
 reception_status text NOT NULL DEFAULT 'OPEN' CHECK(reception_status IN ('OPEN','ACKNOWLEDGED','PLANNED','DECLINED')), status_revision bigint NOT NULL DEFAULT 0 CHECK(status_revision>=0), status_changed_at timestamptz NOT NULL DEFAULT now(), status_changed_by uuid REFERENCES user_principals(id),
 public_disclosure_policy_version integer NOT NULL, public_disclosure_acknowledged_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,post_id)
);
CREATE TABLE comments (id uuid PRIMARY KEY, feedback_id uuid NOT NULL UNIQUE REFERENCES feedback(id), body text NOT NULL CHECK(length(body) BETWEEN 1 AND 1000));
CREATE TABLE proposals (id uuid PRIMARY KEY, feedback_id uuid NOT NULL UNIQUE, post_id uuid NOT NULL, base_layout_snapshot_id uuid NOT NULL, description text NOT NULL CHECK(length(description) BETWEEN 1 AND 2000), created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(feedback_id,post_id) REFERENCES feedback(id,post_id), FOREIGN KEY(post_id,base_layout_snapshot_id) REFERENCES posts(id,layout_snapshot_id), UNIQUE(id,base_layout_snapshot_id));
CREATE TABLE proposal_placements (proposal_id uuid NOT NULL, base_layout_snapshot_id uuid NOT NULL, snapshot_furniture_id uuid NOT NULL, x_mm bigint NOT NULL, y_mm bigint NOT NULL, rotation smallint NOT NULL CHECK(rotation IN (0,90,180,270)), PRIMARY KEY(proposal_id,snapshot_furniture_id), FOREIGN KEY(proposal_id,base_layout_snapshot_id) REFERENCES proposals(id,base_layout_snapshot_id), FOREIGN KEY(base_layout_snapshot_id,snapshot_furniture_id) REFERENCES snapshot_furniture(snapshot_id,snapshot_furniture_id));
CREATE TABLE feedback_status_events (id uuid PRIMARY KEY, feedback_id uuid NOT NULL REFERENCES feedback(id), from_status text NOT NULL, to_status text NOT NULL, actor_id uuid NOT NULL REFERENCES user_principals(id), revision bigint NOT NULL CHECK(revision>0), occurred_at timestamptz NOT NULL DEFAULT now(), request_id text NOT NULL, UNIQUE(feedback_id,revision));
CREATE INDEX feedback_post_order_idx ON feedback(post_id,created_at,id);
CREATE INDEX feedback_post_status_order_idx ON feedback(post_id,reception_status,created_at,id);

CREATE TABLE audit_events (
 id uuid PRIMARY KEY, action text NOT NULL, actor_type text NOT NULL, actor_id uuid REFERENCES user_principals(id),
 target_post_id uuid REFERENCES posts(id), target_comment_id uuid REFERENCES comments(id), target_proposal_id uuid REFERENCES proposals(id),
 reason_code text, reason_note text, request_id text NOT NULL, idempotency_record_id uuid, metadata jsonb NOT NULL DEFAULT '{}', occurred_at timestamptz NOT NULL DEFAULT now(), policy_version integer NOT NULL, retention_policy_version integer,
 CHECK(num_nonnulls(target_post_id,target_comment_id,target_proposal_id)=1), CHECK(reason_note IS NULL OR length(reason_note) BETWEEN 1 AND 500)
);
CREATE UNIQUE INDEX audit_takedown_target_post_idx ON audit_events(target_post_id) WHERE action='CONTENT_TAKEN_DOWN' AND target_post_id IS NOT NULL;
CREATE UNIQUE INDEX audit_takedown_target_comment_idx ON audit_events(target_comment_id) WHERE action='CONTENT_TAKEN_DOWN' AND target_comment_id IS NOT NULL;
CREATE UNIQUE INDEX audit_takedown_target_proposal_idx ON audit_events(target_proposal_id) WHERE action='CONTENT_TAKEN_DOWN' AND target_proposal_id IS NOT NULL;
CREATE INDEX audit_target_post_order_idx ON audit_events(target_post_id,occurred_at,id) WHERE target_post_id IS NOT NULL;

CREATE TABLE author_withdrawals (id uuid PRIMARY KEY, actor_id uuid NOT NULL REFERENCES user_principals(id), target_post_id uuid REFERENCES posts(id), target_comment_id uuid REFERENCES comments(id), target_proposal_id uuid REFERENCES proposals(id), reason_code text NOT NULL, reason_note text, occurred_at timestamptz NOT NULL DEFAULT now(), request_id text NOT NULL, CHECK(num_nonnulls(target_post_id,target_comment_id,target_proposal_id)=1), CHECK((reason_code='OTHER' AND reason_note IS NOT NULL AND length(reason_note) BETWEEN 1 AND 500) OR (reason_code<>'OTHER' AND reason_note IS NULL)));
CREATE UNIQUE INDEX withdrawals_post_unique ON author_withdrawals(target_post_id) WHERE target_post_id IS NOT NULL;
CREATE UNIQUE INDEX withdrawals_comment_unique ON author_withdrawals(target_comment_id) WHERE target_comment_id IS NOT NULL;
CREATE UNIQUE INDEX withdrawals_proposal_unique ON author_withdrawals(target_proposal_id) WHERE target_proposal_id IS NOT NULL;
CREATE TABLE moderation_takedowns (id uuid PRIMARY KEY, actor_id uuid NOT NULL REFERENCES user_principals(id), target_post_id uuid REFERENCES posts(id), target_comment_id uuid REFERENCES comments(id), target_proposal_id uuid REFERENCES proposals(id), reason_code text NOT NULL, note text, audit_event_id uuid NOT NULL UNIQUE REFERENCES audit_events(id), occurred_at timestamptz NOT NULL DEFAULT now(), request_id text NOT NULL, CHECK(num_nonnulls(target_post_id,target_comment_id,target_proposal_id)=1));
CREATE UNIQUE INDEX takedowns_post_unique ON moderation_takedowns(target_post_id) WHERE target_post_id IS NOT NULL;
CREATE UNIQUE INDEX takedowns_comment_unique ON moderation_takedowns(target_comment_id) WHERE target_comment_id IS NOT NULL;
CREATE UNIQUE INDEX takedowns_proposal_unique ON moderation_takedowns(target_proposal_id) WHERE target_proposal_id IS NOT NULL;

CREATE TABLE reports (
 id uuid PRIMARY KEY, reporter_user_id uuid REFERENCES user_principals(id), anonymous_scope_id text, target_post_id uuid REFERENCES posts(id), target_comment_id uuid REFERENCES comments(id), target_proposal_id uuid REFERENCES proposals(id),
 reason_code text NOT NULL, details text, status text NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','REVIEWING','ACTIONED','DISMISSED')), revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0), assigned_moderator_id uuid REFERENCES user_principals(id), status_changed_at timestamptz NOT NULL DEFAULT now(), linked_takedown_audit_id uuid REFERENCES audit_events(id), created_at timestamptz NOT NULL DEFAULT now(), retention_policy_version integer,
 CHECK(num_nonnulls(reporter_user_id,anonymous_scope_id)=1), CHECK(num_nonnulls(target_post_id,target_comment_id,target_proposal_id)=1), CHECK((status='OPEN' AND assigned_moderator_id IS NULL AND linked_takedown_audit_id IS NULL) OR (status='REVIEWING' AND assigned_moderator_id IS NOT NULL AND linked_takedown_audit_id IS NULL) OR (status='ACTIONED' AND assigned_moderator_id IS NOT NULL AND linked_takedown_audit_id IS NOT NULL) OR (status='DISMISSED' AND assigned_moderator_id IS NOT NULL AND linked_takedown_audit_id IS NULL))
);
CREATE TABLE report_status_events (id uuid PRIMARY KEY, report_id uuid NOT NULL REFERENCES reports(id), from_status text NOT NULL, to_status text NOT NULL, actor_id uuid NOT NULL REFERENCES user_principals(id), revision bigint NOT NULL CHECK(revision>0), linked_takedown_audit_id uuid REFERENCES audit_events(id), occurred_at timestamptz NOT NULL DEFAULT now(), request_id text NOT NULL, UNIQUE(report_id,revision));
CREATE INDEX reports_queue_idx ON reports(status,created_at,id);
CREATE INDEX reports_assignee_queue_idx ON reports(assigned_moderator_id,status,created_at,id);

CREATE TABLE idempotency_records (id uuid PRIMARY KEY, scope_id text NOT NULL, operation text NOT NULL, key text NOT NULL CHECK(length(key) BETWEEN 8 AND 128), request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'), result_status integer NOT NULL, result_code text NOT NULL, resource_id uuid, event_id uuid, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, UNIQUE(scope_id,operation,key), CHECK(expires_at>=created_at+interval '24 hours'));
ALTER TABLE audit_events ADD CONSTRAINT audit_idempotency_fk FOREIGN KEY(idempotency_record_id) REFERENCES idempotency_records(id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX idempotency_expiry_idx ON idempotency_records(expires_at);
CREATE TABLE draft_list_snapshots (id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES user_principals(id), state_filter text NOT NULL CHECK(state_filter IN ('ACTIVE','PUBLISHED')), expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE draft_list_snapshot_members (list_snapshot_id uuid NOT NULL REFERENCES draft_list_snapshots(id) ON DELETE CASCADE, draft_id uuid NOT NULL REFERENCES drafts(id), sort_updated_at timestamptz NOT NULL, sort_id uuid NOT NULL, PRIMARY KEY(list_snapshot_id,draft_id));
CREATE INDEX draft_list_members_order_idx ON draft_list_snapshot_members(list_snapshot_id,sort_updated_at DESC,sort_id DESC);
CREATE TABLE anonymous_challenge_claims (issuer_hash text NOT NULL, jti_hash text NOT NULL, expires_at timestamptz NOT NULL, PRIMARY KEY(issuer_hash,jti_hash));
