-- ddl-transaction: on
CREATE FUNCTION valid_internal_roles(candidate_roles text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$ SELECT cardinality(candidate_roles) BETWEEN 1 AND 3
  AND candidate_roles <@ ARRAY['USER','MODERATOR','AUDITOR']::text[]
  AND cardinality(candidate_roles) = (
    SELECT count(DISTINCT role_name)::integer
    FROM unnest(candidate_roles) AS candidate(role_name)
  ) $$;

REVOKE ALL ON FUNCTION valid_internal_roles(text[]) FROM PUBLIC;

CREATE TABLE internal_role_grants (
  user_id uuid PRIMARY KEY REFERENCES user_principals(id),
  grant_version bigint NOT NULL DEFAULT 0 CHECK(grant_version BETWEEN 0 AND 9007199254740991),
  roles text[] NOT NULL DEFAULT ARRAY['USER']::text[] CHECK(valid_internal_roles(roles)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK(updated_at>=created_at)
);

INSERT INTO internal_role_grants(user_id)
SELECT id FROM user_principals;

CREATE TABLE auth_sessions (
  id text PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 256 AND id ~ '^[A-Za-z0-9_-]+$'),
  session_hash text NOT NULL UNIQUE CHECK(session_hash ~ '^[0-9a-f]{64}$'),
  csrf_hash text NOT NULL CHECK(csrf_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid NOT NULL REFERENCES user_principals(id),
  grant_version bigint NOT NULL CHECK(grant_version BETWEEN 0 AND 9007199254740991),
  issued_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  rotated_at timestamptz,
  CHECK(issued_at<idle_expires_at AND idle_expires_at<=absolute_expires_at),
  CHECK(revoked_at IS NULL OR revoked_at>=issued_at),
  CHECK(rotated_at IS NULL OR rotated_at>=issued_at)
);

CREATE INDEX auth_sessions_user_active_idx
  ON auth_sessions(user_id,absolute_expires_at)
  WHERE revoked_at IS NULL AND rotated_at IS NULL;
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions(absolute_expires_at);

CREATE TABLE oidc_login_transactions (
  id text PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 256 AND id ~ '^[A-Za-z0-9_-]+$'),
  state_hash text NOT NULL UNIQUE CHECK(state_hash ~ '^[0-9a-f]{64}$'),
  nonce_hash text NOT NULL UNIQUE CHECK(nonce_hash ~ '^[0-9a-f]{64}$'),
  code_verifier text NOT NULL CHECK(length(code_verifier) BETWEEN 43 AND 128 AND code_verifier ~ '^[A-Za-z0-9._~-]+$'),
  issuer text NOT NULL CHECK(length(issuer) BETWEEN 1 AND 2048),
  redirect_uri text NOT NULL CHECK(length(redirect_uri) BETWEEN 1 AND 2048),
  return_to text NOT NULL CHECK(
    length(return_to) BETWEEN 1 AND 2048
    AND left(return_to,1)='/'
    AND left(return_to,2)<>'//'
    AND position(E'\\' in return_to)=0
    AND return_to !~ '[[:cntrl:]]'
  ),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(created_at<expires_at),
  CHECK(consumed_at IS NULL OR (consumed_at>=created_at AND consumed_at<expires_at))
);

CREATE INDEX oidc_login_transactions_expiry_idx
  ON oidc_login_transactions(expires_at)
  WHERE consumed_at IS NULL;

REVOKE ALL ON internal_role_grants,auth_sessions,oidc_login_transactions
  FROM PUBLIC,furniture_app,furniture_auditor;
GRANT SELECT ON internal_role_grants TO furniture_app;
GRANT INSERT(user_id) ON internal_role_grants TO furniture_app;
GRANT EXECUTE ON FUNCTION valid_internal_roles(text[]) TO furniture_app;
GRANT SELECT ON auth_sessions,oidc_login_transactions TO furniture_app;
GRANT INSERT(id,session_hash,csrf_hash,user_id,grant_version,issued_at,idle_expires_at,absolute_expires_at)
  ON auth_sessions TO furniture_app;
GRANT UPDATE(idle_expires_at,revoked_at,rotated_at)
  ON auth_sessions TO furniture_app;
GRANT INSERT(id,state_hash,nonce_hash,code_verifier,issuer,redirect_uri,return_to,expires_at)
  ON oidc_login_transactions TO furniture_app;
GRANT UPDATE(consumed_at) ON oidc_login_transactions TO furniture_app;

REVOKE UPDATE ON feedback,reports FROM furniture_app;
GRANT UPDATE(reception_status,status_revision,status_changed_at,status_changed_by)
  ON feedback TO furniture_app;
GRANT UPDATE(status,revision,assigned_moderator_id,status_changed_at,linked_takedown_audit_id)
  ON reports TO furniture_app;
