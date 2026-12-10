BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path TO agentscope,pg_catalog;
CREATE TABLE IF NOT EXISTS skill_import_files(resource_id TEXT NOT NULL,user_id TEXT NOT NULL,path TEXT NOT NULL,body BYTEA NOT NULL,PRIMARY KEY(resource_id,path));
ALTER TABLE skill_import_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON skill_import_files FROM PUBLIC,anon,authenticated;
COMMIT;
