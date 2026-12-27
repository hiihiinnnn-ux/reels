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

-- Community identity is always linked by the verified scope, never the mutable handle.
CREATE TABLE IF NOT EXISTS sr_people (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 scope text UNIQUE NOT NULL,
 name text NOT NULL,
 handle text,
 avatar text,
 batch uuid,
 bio text NOT NULL DEFAULT '' CHECK(length(bio)<=150),
 visible boolean NOT NULL DEFAULT false,
 updated timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sr_handle ON sr_people(lower(handle));
CREATE TABLE IF NOT EXISTS sr_posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author uuid NOT NULL REFERENCES sr_people,
 caption text NOT NULL CHECK(length(caption)<=600),
 ig text CHECK(ig ~ '^[a-zA-Z0-9_-]{8,24}$'),
 media text UNIQUE,
 cover text CHECK(length(cover)<=48000),
 created timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(ig,media)=1)
);
CREATE INDEX IF NOT EXISTS sr_created ON sr_posts(created DESC);
CREATE INDEX IF NOT EXISTS sr_author ON sr_posts(author,created DESC);
CREATE TABLE IF NOT EXISTS sr_uploads (
 path text PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES sr_people,
 mime text NOT NULL,
 bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 26214400),
 created timestamptz NOT NULL DEFAULT now(),
 used boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS sr_upload_owner ON sr_uploads(owner_id,created);
CREATE TABLE IF NOT EXISTS sr_edges (
 actor uuid NOT NULL REFERENCES sr_people,
 target uuid NOT NULL REFERENCES sr_people,
 kind text NOT NULL CHECK(kind IN ('follow','block')),
 PRIMARY KEY(actor,target,kind), CHECK(actor<>target)
);
CREATE INDEX IF NOT EXISTS sr_target ON sr_edges(target,kind);
CREATE TABLE IF NOT EXISTS sr_marks (
 person uuid NOT NULL REFERENCES sr_people,
 post uuid NOT NULL REFERENCES sr_posts ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('like','save','repost','watch')),
 created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(person,post,kind)
);
CREATE INDEX IF NOT EXISTS sr_mark_post ON sr_marks(post,kind);
CREATE TABLE IF NOT EXISTS sr_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 person uuid NOT NULL REFERENCES sr_people,
 post uuid NOT NULL REFERENCES sr_posts ON DELETE CASCADE,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 360),
 created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sr_comments_post ON sr_comments(post,created DESC);
CREATE TABLE IF NOT EXISTS sr_reports (
 person uuid NOT NULL REFERENCES sr_people,
 post uuid NOT NULL REFERENCES sr_posts ON DELETE CASCADE,
 reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 300),
 created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(person,post)
);
CREATE TABLE IF NOT EXISTS sr_limits (
 person uuid NOT NULL REFERENCES sr_people,
 bucket text NOT NULL,
 start_at timestamptz NOT NULL,
 hits int NOT NULL,
 PRIMARY KEY(person,bucket)
);
CREATE OR REPLACE VIEW sr_exclusions AS
 SELECT actor AS viewer,target AS excluded FROM sr_edges WHERE kind='block'
 UNION ALL SELECT target,actor FROM sr_edges WHERE kind='block';
CREATE OR REPLACE VIEW sr_profiles AS
 SELECT p.id,p.name,p.handle,p.avatar,p.bio,p.visible,
 (SELECT count(*)::int FROM sr_posts WHERE author=p.id) AS posts,
 (SELECT count(*)::int FROM sr_edges WHERE kind='follow' AND target=p.id) AS followers,
 (SELECT count(*)::int FROM sr_edges WHERE kind='follow' AND actor=p.id) AS following
 FROM sr_people p;
CREATE OR REPLACE VIEW sr_entries AS
 SELECT p.*,a.handle,a.name,a.avatar,
 (SELECT count(*)::int FROM sr_marks WHERE post=p.id AND kind='like') AS likes,
 (SELECT count(*)::int FROM sr_marks WHERE post=p.id AND kind='watch') AS views,
 (SELECT count(*)::int FROM sr_comments WHERE post=p.id) AS comments
 FROM sr_posts p JOIN sr_people a ON a.id=p.author;
