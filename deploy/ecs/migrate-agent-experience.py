#!/usr/bin/env python3
"""Apply the additive agent migrations using the existing ECS backend RLS policy."""
import argparse
from pathlib import Path
import re
import subprocess

TABLES=('conversation_shares','studio_teams','studio_team_members','team_agent_releases','team_agent_requests','team_memory_requests','team_memories','skill_import_files')
# The first migration adds five tables, followed by two memory tables and one file table.
MIGRATIONS=('202612080001_team_agents_and_session_archive.sql','202612090001_team_memory_review.sql','202612090002_skill_import_files.sql')

def migration_sql(source):
    chunks=["BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s'; SET LOCAL search_path TO agentscope,pg_catalog;"]
    for name in MIGRATIONS:
        text=(source/'supabase/migrations'/name).read_text()
        text=re.sub(r'^(BEGIN;|COMMIT;)\s*$', '', text, flags=re.M)
        # Standalone ECS PostgreSQL has no Supabase browser roles.
        text=re.sub(r'FROM PUBLIC\s*,\s*anon\s*,\s*authenticated', 'FROM PUBLIC', text, flags=re.I)
        chunks.append(text)
    for table in TABLES:
        chunks.append('GRANT SELECT,INSERT,UPDATE,DELETE ON agentscope.'+table+' TO agentscope_app;')
        chunks.append("DO $acl$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='agentscope' AND tablename='"+table+"' AND policyname='backend_access') THEN CREATE POLICY backend_access ON agentscope."+table+" TO agentscope_app USING (true) WITH CHECK (true); END IF; END $acl$;")
    chunks.append('COMMIT;')
    return '\n'.join(chunks)

def apply(source,database):
    if not re.fullmatch(r'[a-zA-Z0-9_]+',database):raise ValueError('Invalid database')
    subprocess.run(['docker','exec','-i','moonclaw-db-postgres-1','psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d',database],input=migration_sql(source).encode(),check=True,stdout=subprocess.DEVNULL)
    print('PASS additive agent migrations and backend RLS grants: '+database,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('source',type=Path);parser.add_argument('--database',required=True);args=parser.parse_args();apply(args.source.resolve(),args.database)
