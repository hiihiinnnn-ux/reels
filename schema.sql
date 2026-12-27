CREATE TABLE IF NOT EXISTS safreels_sessions (
  session_hash text PRIMARY KEY,
  replay_hash text UNIQUE NOT NULL,
  scope text NOT NULL,
  role text,
  batch_id uuid,
  batch_role text,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '90 minutes',
  revoked boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS safreels_expiry ON safreels_sessions(expires_at);
