#!/usr/bin/env python3
"""Prepare an isolated PostgreSQL candidate, then release Web and backend with rollback."""
import argparse
import datetime
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from urllib.parse import urlsplit,urlunsplit
from urllib.request import urlopen

APP=Path('/opt/moonclaw/app');COMPOSE=APP/'compose.ecs.yml';DB='moonclaw-db-postgres-1'

def run(*args,**kwargs):return subprocess.run(args,check=True,cwd=str(APP),**kwargs)
def output(*args):return subprocess.check_output(args,cwd=str(APP)).decode().strip()
def compose(path,*args):return ['docker','compose','--project-directory',str(APP),'--env-file',str(APP/'.env'),'-p','agentscope-ecs','-f',str(path),*args]
def config(path):return json.loads(output(*compose(path,'config','--format','json')))
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def psql(database,sql):return output('docker','exec',DB,'psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d',database,'-Atc',sql)
def wait(base,commit=None):
    last=None
    for _ in range(120):
        try:
            with urlopen(base+'/api/console/health',timeout=5) as response:health=json.load(response)
            if health.get('database')!='postgresql':raise RuntimeError('Unexpected database')
            if commit:
                with urlopen(base+'/release.json',timeout=5) as response:assert json.load(response)['commit']==commit
            return
        except Exception as error:last=type(error).__name__;time.sleep(2)
    raise RuntimeError('Candidate did not become ready: '+str(last))
def probe(base,commit):
    wait(base,commit)
    for route in ('/','/store-demo','/operations','/expert-training-demo','/agent-share-demo','/products-demo','/materials-demo'):
        with urlopen(base+route,timeout=20) as response:
            if response.status!=200:raise RuntimeError('Unhealthy route: '+route)
    print('PASS candidate Web routes and source revision',flush=True)
def web_fingerprint(source):
    digest=hashlib.sha256()
    for relative in ('app','components','lib','public','vendor/agentscope-web-ui','scripts'):
        for path in sorted((source/relative).rglob('*')):
            if not path.is_file() or path.is_symlink():continue
            name=str(path.relative_to(source))
            if any(part in ('node_modules','dist','__pycache__') for part in path.relative_to(source).parts) or path.name.endswith('.tsbuildinfo'):continue
            if name=='public/release.json' or name.startswith(('public/agentscope-admin/','public/operations-demo/ui/','public/pdfjs/')):continue
            digest.update(name.encode());digest.update(path.read_bytes())
    for name in ('package.json','package-lock.json','next.config.ts','tsconfig.json','postcss.config.mjs','vite.config.ts'):
        path=source/name
        if path.exists():digest.update(name.encode());digest.update(path.read_bytes())
    return digest.hexdigest()

PREVIEW_APP = """from contextlib import asynccontextmanager
from service.main import app, platform_catalog
@asynccontextmanager
async def candidate_lifespan(app):
    await platform_catalog.prepare_schema()
    await platform_catalog.seed()
    try:
        yield
    finally:
        await platform_catalog.close()
app.router.lifespan_context = candidate_lifespan
"""

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('source',type=Path);parser.add_argument('--commit',required=True);parser.add_argument('--reuse-web-image');parser.add_argument('--phase',choices=('prepare','activate'),required=True);args=parser.parse_args()
    source=args.source.resolve();folder=source.parent;release=folder.name
    if source.name!='source' or folder.parent!=Path('/opt/moonclaw/releases') or not re.fullmatch(r'[\w.-]{2,80}',release) or not re.fullmatch(r'[a-f0-9]{40}',args.commit):raise ValueError('Invalid release source or commit')
    spec=importlib.util.spec_from_file_location('agent_migrations',source/'deploy/ecs/migrate-agent-experience.py');migration=importlib.util.module_from_spec(spec);spec.loader.exec_module(migration)
    plan_file=folder/'release-plan.json';prepared=folder/'prepared.json'
    web='agentscope-ecs-web:'+release;backend='agentscope-ecs-backend:'+release
    if args.phase=='prepare':
        if prepared.exists() or plan_file.exists():raise RuntimeError('Release already prepared; use a new directory')
        previous=config(COMPOSE);text=COMPOSE.read_text();(folder/'previous-compose.yml').write_text(text);(folder/'previous-compose.yml').chmod(0o600)
        plan={'commit':args.commit,'release':release,'compose_sha256':sha(COMPOSE),'previous_web':previous['services']['web']['image'],'previous_backend':previous['services']['backend']['image'],'web':web,'backend':backend,'proxy_id':output('docker','inspect','--format','{{.Id}}','agentscope-ecs-proxy-1'),'db_id':output('docker','inspect','--format','{{.Id}}',DB)}
        plan_file.write_text(json.dumps(plan,indent=2)+'\n');plan_file.chmod(0o600)
        metadata={'commit':args.commit,'release':release,'built_at':datetime.datetime.utcnow().isoformat()+'Z'};(source/'public/release.json').write_text(json.dumps(metadata)+'\n')
        # Reuse the verified production dependency layer; Python dependencies are unchanged.
        for relative in ('service/requirements.lock','deploy/railway/requirements.txt'):
            remote=output('docker','exec','agentscope-ecs-backend-1','sha256sum','/app/'+relative).split()[0]
            if remote!=sha(source/relative):raise RuntimeError('Backend dependencies changed; require a full image build')
        dockerfile=folder/'Dockerfile.backend'
        dockerfile.write_text('FROM '+plan['previous_backend']+'\nWORKDIR /app\nCOPY service ./service\nCOPY docs ./docs\nCOPY README.md ./README.md\nLABEL org.opencontainers.image.revision="'+args.commit+'"\n')
        run('docker','build','-f',str(dockerfile),'-t',backend,str(source))
        dockerfile=folder/'Dockerfile.web'
        if args.reuse_web_image:
            prefix='agentscope-ecs-web:'
            if not args.reuse_web_image.startswith(prefix):raise ValueError('Invalid Web image')
            old_release=args.reuse_web_image[len(prefix):]
            if not re.fullmatch(r'[\w.-]{2,80}',old_release):raise ValueError('Invalid Web release')
            old_source=Path('/opt/moonclaw/releases')/old_release/'source'
            if not old_source.exists() or web_fingerprint(old_source)!=web_fingerprint(source):raise RuntimeError('Frontend sources changed; a full Web build is required')
            old_metadata=json.loads((old_source/'public/release.json').read_text())
            old_revision=output('docker','image','inspect','--format','{{index .Config.Labels "org.opencontainers.image.revision"}}',args.reuse_web_image)
            if old_revision!=old_metadata['commit']:raise RuntimeError('Web image provenance mismatch')
            text='FROM '+args.reuse_web_image+'\nUSER root\nCOPY public/release.json /app/public/release.json\nUSER app\n'
            plan['web_content_commit']=old_revision;plan['web_fingerprint']=web_fingerprint(source)
            plan_file.write_text(json.dumps(plan,indent=2)+'\n')
        else:
            text=(source/'deploy/railway/Dockerfile.web').read_text().replace('ENV NEXT_TELEMETRY_DISABLED=1','ENV NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024"',1)
        text+='\nLABEL org.opencontainers.image.revision="'+args.commit+'"\n';dockerfile.write_text(text)
        run('docker','build','-f',str(dockerfile),'-t',web,str(source))
        # The production database is untouched during candidate validation.
        run('/opt/moonclaw/database/backup-database.sh')
        backup=max(Path('/opt/moonclaw/database/backups').glob('agentscope-*.dump'),key=lambda path:path.stat().st_mtime)
        preview_db='agent_preview_'+args.commit[:12];backend_name='agent-preview-backend-'+args.commit[:12];web_name='agent-preview-web-'+args.commit[:12]
        if psql('postgres',"SELECT datname FROM pg_database WHERE datname='"+preview_db+"'"):raise RuntimeError('Preview database already exists')
        preview_env=folder/'preview.env';data=folder/'preview-data';data.mkdir(mode=0o700)
        preview_entry=folder/'agent_release_preview.py';preview_entry.write_text(PREVIEW_APP)
        psql('postgres','CREATE DATABASE '+preview_db)
        try:
            with backup.open('rb') as stream:run('docker','exec','-i',DB,'pg_restore','-U','postgres','-d',preview_db,stdin=stream,stdout=subprocess.DEVNULL)
            migration.apply(source,preview_db)
            environment=json.loads(output('docker','inspect','--format','{{json .Config.Env}}','agentscope-ecs-backend-1'))
            values=dict(item.split('=',1) for item in environment if '=' in item);url=urlsplit(values['DATABASE_URL']);preview_url=urlunsplit((url.scheme,url.netloc,'/'+preview_db,url.query,url.fragment))
            preview_env.write_text('DATABASE_URL='+preview_url+'\nAGENTSCOPE_SERVERLESS=0\n');preview_env.chmod(0o600)
            run('docker','create','--name',backend_name,'--network','agentscope-ecs_default','--env-file','/opt/moonclaw/config/backend.env','--env-file',str(preview_env),'-v',str(data)+':/data:Z','-v',str(preview_entry)+':/app/agent_release_preview.py:ro,Z',backend,'python','-m','uvicorn','agent_release_preview:app','--host','0.0.0.0','--port','8790',stdout=subprocess.DEVNULL)
            run('docker','network','connect','moonclaw-db_default',backend_name);run('docker','start',backend_name,stdout=subprocess.DEVNULL)
            run('docker','run','-d','--name',web_name,'--network','agentscope-ecs_default','-e','AGENTSCOPE_SERVICE_URL=http://'+backend_name+':8790','-p','127.0.0.1::8080',web,stdout=subprocess.DEVNULL)
            port=output('docker','port',web_name,'8080/tcp').split(':')[-1];base='http://127.0.0.1:'+port
            probe(base,args.commit)
            run('python3',str(source/'deploy/ecs/smoke-agent-experience.py'),'--base',base,'--backend-container',backend_name)
            prepared.write_text(json.dumps({**metadata,'backup':str(backup),'candidate_verified':True},indent=2)+'\n')
            print('PREPARE_SUCCESS '+release,flush=True)
        finally:
            for name in (web_name,backend_name):subprocess.run(['docker','rm','-f',name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            psql('postgres','DROP DATABASE '+preview_db+' WITH (FORCE)')
            if preview_env.exists():preview_env.unlink()
            shutil.rmtree(str(data))
        return
    if not prepared.exists():raise RuntimeError('Candidate verification required before activation')
    plan=json.loads(plan_file.read_text())
    if plan['commit']!=args.commit or sha(COMPOSE)!=plan['compose_sha256']:raise RuntimeError('Production or source changed after preparation')
    for image in (web,backend):
        if output('docker','image','inspect','--format','{{index .Config.Labels "org.opencontainers.image.revision"}}',image)!=args.commit:raise RuntimeError('Unexpected image revision')
    previous=COMPOSE.read_text();lines=previous.splitlines(keepends=True);service=None;replaced=0
    for index,line in enumerate(lines):
        if re.match(r'^  [\w-]+:\s*$',line):service=line.strip()[:-1]
        if service in ('web','backend') and line.startswith('    image:'):
            lines[index]='    image: '+{'web':web,'backend':backend}[service]+'\n';replaced+=1
        if service in ('web','backend') and line.startswith('      context:'):
            lines[index]='      context: '+str(source)+'\n';replaced+=1
    if replaced!=4:raise RuntimeError('Unrecognized application Compose')
    candidate=folder/'candidate-compose.yml';candidate.write_text(''.join(lines));candidate.chmod(0o600)
    expected=config(COMPOSE);updated=config(candidate)
    for name,image in (('web',web),('backend',backend)):
        expected['services'][name]['image']=image;expected['services'][name]['build']['context']=str(source)
    if expected!=updated:raise RuntimeError('Unexpected production configuration change')
    run('/opt/moonclaw/database/backup-database.sh')
    activation_backup=max(Path('/opt/moonclaw/database/backups').glob('agentscope-*.dump'),key=lambda path:path.stat().st_mtime)
    migration.apply(source,'agentscope')
    try:
        if sha(COMPOSE)!=plan['compose_sha256']:raise RuntimeError('Compose changed before activation')
        COMPOSE.write_text(candidate.read_text());COMPOSE.chmod(0o600)
        run(*compose(COMPOSE,'up','-d','--no-deps','--wait','--wait-timeout','180','backend'))
        run(*compose(COMPOSE,'up','-d','--no-deps','web'))
        probe('http://127.0.0.1:8080',args.commit)
        run('python3',str(source/'deploy/ecs/smoke-app.py'))
        run('python3',str(source/'deploy/ecs/smoke-agent-experience.py'),'--base','http://127.0.0.1:8080','--backend-container','agentscope-ecs-backend-1')
        for name,key in ((DB,'db_id'),('agentscope-ecs-proxy-1','proxy_id')):
            if output('docker','inspect','--format','{{.Id}}',name)!=plan[key]:raise RuntimeError('Unexpected infrastructure replacement')
    except BaseException:
        COMPOSE.write_text(previous);COMPOSE.chmod(0o600)
        run(*compose(COMPOSE,'up','-d','--no-deps','backend','web'))
        print('ROLLBACK restored previous application images; additive schema preserved',flush=True);raise
    result={**json.loads(prepared.read_text()),'candidate_backup':json.loads(prepared.read_text())['backup'],'backup':str(activation_backup),'activated_at':datetime.datetime.utcnow().isoformat()+'Z','web':web,'backend':backend,'previous_web':plan['previous_web'],'previous_backend':plan['previous_backend']}
    (folder/'release.json').write_text(json.dumps(result,indent=2)+'\n')
    print('RELEASE_SUCCESS '+release+' '+args.commit,flush=True)
if __name__=='__main__':main()
