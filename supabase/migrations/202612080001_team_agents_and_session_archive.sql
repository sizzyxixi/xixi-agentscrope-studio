-- Additive alignment for conversation archives and reviewed enterprise agents.
-- Existing account, conversation and resource records are preserved.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET LOCAL search_path TO agentscope, pg_catalog;

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS archived INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS conversation_shares (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, team_id TEXT NOT NULL,
  snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_teams (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_team_members (
  team_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL,
  PRIMARY KEY (team_id, user_id)
);
CREATE TABLE IF NOT EXISTS team_agent_releases (
  id TEXT PRIMARY KEY, team_id TEXT NOT NULL, owner_id TEXT NOT NULL,
  source_id TEXT NOT NULL, package_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS team_agent_requests (
  id TEXT PRIMARY KEY, team_id TEXT NOT NULL, owner_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL, source_id TEXT NOT NULL, release_id TEXT,
  package_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  owner_vote TEXT, admin_vote TEXT, owner_reviewer TEXT, admin_reviewer TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_team_members_user ON studio_team_members(user_id);
CREATE INDEX IF NOT EXISTS team_agent_releases_team ON team_agent_releases(team_id);
CREATE INDEX IF NOT EXISTS team_agent_requests_team ON team_agent_requests(team_id, created_at DESC);

ALTER TABLE conversation_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_agent_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_agent_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON conversation_shares, studio_teams, studio_team_members,
  team_agent_releases, team_agent_requests FROM PUBLIC, anon, authenticated;
COMMIT;
