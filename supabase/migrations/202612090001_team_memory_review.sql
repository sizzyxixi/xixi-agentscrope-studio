BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET LOCAL search_path TO agentscope, pg_catalog;
CREATE TABLE IF NOT EXISTS team_memory_requests (
  id TEXT PRIMARY KEY,team_id TEXT NOT NULL,source_id TEXT NOT NULL,
  content TEXT NOT NULL,applicant_id TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',
  reviewer_id TEXT,note TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS team_memories (
  id TEXT PRIMARY KEY,team_id TEXT NOT NULL,source_id TEXT NOT NULL,
  content TEXT NOT NULL,request_id TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS team_memory_requests_source ON team_memory_requests(team_id,source_id,status);
CREATE INDEX IF NOT EXISTS team_memories_source ON team_memories(team_id,source_id);
ALTER TABLE team_memory_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_memories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON team_memory_requests,team_memories FROM PUBLIC,anon,authenticated;
COMMIT;
