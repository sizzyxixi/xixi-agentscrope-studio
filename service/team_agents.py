"""Tenant-scoped agent releases with independent owner/admin approvals.

Owner currently means the source agent's owner. Published resources are append-only;
memories are one-time per-recipient snapshots, schedules are paused personal copies.
"""
from __future__ import annotations
import base64
import copy
import json
import uuid
import os
import re
from .store import utc_now
from .team_memory import TeamMemory

class TeamAgents:
    def __init__(self, cap):
        self.cap, self.store = cap, cap.store
        with self.store._lock:
            self.store._conn.executescript('''
            CREATE TABLE IF NOT EXISTS conversation_shares(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,team_id TEXT NOT NULL,snapshot_json TEXT NOT NULL,created_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS studio_teams(id TEXT PRIMARY KEY,name TEXT NOT NULL,created_by TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS studio_team_members(team_id TEXT NOT NULL,user_id TEXT NOT NULL,role TEXT NOT NULL,PRIMARY KEY(team_id,user_id));
            CREATE TABLE IF NOT EXISTS team_agent_releases(id TEXT PRIMARY KEY,team_id TEXT NOT NULL,owner_id TEXT NOT NULL,source_id TEXT NOT NULL,package_json TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1);
            CREATE TABLE IF NOT EXISTS team_agent_requests(id TEXT PRIMARY KEY,team_id TEXT NOT NULL,owner_id TEXT NOT NULL,applicant_id TEXT NOT NULL,source_id TEXT NOT NULL,release_id TEXT,package_json TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',owner_vote TEXT,admin_vote TEXT,owner_reviewer TEXT,admin_reviewer TEXT,created_at TEXT NOT NULL);
            ''')
            self.store._conn.commit()
        self.team_memory=TeamMemory(self)
    def rows(self, sql, args=()):
        with self.store._lock:
            return [dict(row) for row in self.store._conn.execute(sql,args).fetchall()]
    def member(self, user_id, team_id):
        rows=self.rows('SELECT role FROM studio_team_members WHERE user_id=? AND team_id=?',(user_id,team_id))
        if not rows: raise ValueError('无权访问此企业团队。')
        return rows[0]['role']
    def teams(self,user_id):
        return self.rows('SELECT t.*,m.role FROM studio_teams t JOIN studio_team_members m ON m.team_id=t.id WHERE m.user_id=? ORDER BY t.name,t.id',(user_id,))
    def current_team(self,user_id,preferred=None):
        teams=self.teams(user_id)
        if preferred:
            self.member(user_id,preferred)
            return next(team for team in teams if team['id']==preferred)
        if not teams: raise ValueError('请先创建或加入企业团队。')
        return teams[0]
    def create(self,user_id,name):
        name=str(name).strip()
        if not name or len(name)>80: raise ValueError('团队名称需为1–80个字符。')
        tid=uuid.uuid4().hex
        with self.store._lock:
            self.store._conn.execute('INSERT INTO studio_teams VALUES (?,?,?)',(tid,name,user_id))
            self.store._conn.execute('INSERT INTO studio_team_members VALUES (?,?,?)',(tid,user_id,'owner'))
            self.store._conn.commit()
        return {'id':tid,'name':name,'role':'owner'}
    def add_member(self,user_id,team_id,username,role):
        if self.member(user_id,team_id) not in ('owner','admin'): raise ValueError('仅企业管理员可添加成员。')
        if role not in ('member','admin'): raise ValueError('请选择成员或管理员。')
        if role=='admin' and self.member(user_id,team_id)!='owner': raise ValueError('仅企业 Owner 可指定管理员。')
        users=self.rows('SELECT id FROM users WHERE lower(username)=lower(?)',(str(username).strip(),))
        if not users: raise ValueError('用户尚未注册。')
        existing=self.rows('SELECT role FROM studio_team_members WHERE team_id=? AND user_id=?',(team_id,users[0]['id']))
        if existing: raise ValueError('该用户已经是团队成员。')
        with self.store._lock:
            self.store._conn.execute('INSERT INTO studio_team_members VALUES (?,?,?)',(team_id,users[0]['id'],role));self.store._conn.commit()
        return {'ok':True}
    def knowledge(self,user_id):
        return self.rows("SELECT d.id,d.name,d.kb_id FROM rag_documents d JOIN rag_bases b ON b.id=d.kb_id WHERE b.owner_id=? AND b.deleted=0 AND b.enabled=1 AND d.status NOT IN ('deleted','disabled')",(user_id,))
    def profile(self,user_id,agent_id):
        if agent_id=='creative': return {'id':'creative','kind':'agent','name':'创作助手','content':'你是创作助手，帮助用户梳理图片、视频创作需求，规划并改进创意方案。','enabled':True,'builtin':True,'config':{'description':'协助完成图片与视频创作，整理创意、参考资料和生成结果。','avatar':'✦','skill_ids':[],'mcp_ids':[],'tool_ids':[]}}
        return self.cap.agent(user_id,agent_id)
    def expert(self,user_id,agent_id):
        agent=self.profile(user_id,agent_id)
        config=agent['config']
        def allowed(kind,key):
            result=[]
            for resource in self.cap.list(user_id,kind):
                imported_here=resource['config'].get('_agent_id')==agent_id
                general=agent_id=='main' and (resource['enabled'] or resource['config'].get('needs_setup')) and (not resource['config'].get('_agent_id') or resource['config'].get('_team_resource'))
                if imported_here or general or resource['id'] in config.get(key,[]):result.append(resource)
            return result
        return {'agent':agent,'skills':allowed('skill','skill_ids'),'mcps':allowed('mcp','mcp_ids'),
                'knowledge':self.knowledge(user_id),'memories':[r for r in self.cap.list(user_id,'memory') if not r['config'].get('_team_resource') or r['config']['_team_resource']==config.get('_team_agent_id')],
                'schedules':[r for r in self.cap.list(user_id,'schedule') if r['config'].get('agent_id','main')==agent_id],
                'team_memory':self.team_memory.get(user_id,agent_id)}
    def clone(self,user_id,agent_id):
        agent=self.profile(user_id,agent_id)
        config=copy.deepcopy(agent['config']);config.pop('_access_scope',None);config['_share_invites']=[]
        if config.get('avatar') not in ('✦','🧠','📊','🛍️','✍️','💻','🔬','🌍') and not re.fullmatch(r'expert-avatar:(line|pixel|3d):[0-5]',str(config.get('avatar',''))): config['avatar']='✦'
        return self.cap.save(user_id,{'kind':'agent','name':(agent['name']+' · 副本')[:100],'content':agent['content'] or '你是通用经营助手，根据用户要求完成任务。','enabled':True,'config':config})
    def package(self,user_id,agent_id,body,addition=False):
        agent=self.profile(user_id,agent_id)
        # Never accept an instruction/profile supplied by a non-owner collaborator.
        if not addition and (agent.get('builtin') or agent['config'].get('_team_agent_id')): raise ValueError('请先复制为自定义智能体。')
        resources=[]
        for key,kind in (('skill_ids','skill'),('mcp_ids','mcp'),('memory_ids','memory'),('template_ids','schedule')):
            ids=body.get(key,[]) if key in body else (agent['config'].get(key,[]) if key in ('skill_ids','mcp_ids') and not addition else [])
            if not isinstance(ids,list) or len(ids)>100 or any(not isinstance(x,str) for x in ids) or len(ids)!=len(set(ids)): raise ValueError('资源清单无效。')
            if addition and kind in ('memory','schedule') and ids: raise ValueError('协作新增只接受技能、知识文件和 MCP。')
            for rid in ids:
                r=self.cap.get(user_id,rid)
                if r['kind']!=kind: raise ValueError('资源类型不匹配。')
                if addition and r.get('config',{}).get('_team_resource'): raise ValueError('已有团队资源不计为新增内容。')
                r=copy.deepcopy(r)
                if kind=='skill' and r.get('config',{}).get('imported'):
                    r['import_files']=[{'path':item['path'],'data':base64.b64encode(bytes(item['body'])).decode()} for item in self.rows('SELECT path,body FROM skill_import_files WHERE resource_id=? AND user_id=?',(r['id'],user_id))]
                if kind=='mcp':
                    # Endpoint paths, queries, headers and environment variables may all contain credentials.
                    r['config']={'description':r['content'][:300],'provider':r['config'].get('provider','generic'),'needs_setup':True}
                    r['content']='';r['enabled']=False
                if kind=='schedule':
                    keys=('frequency','interval_value','interval_unit','weekdays','month','month_day','month_days','time','timezone')
                    r['config']={k:v for k,v in r['config'].items() if k in keys};r['enabled']=False
                resources.append(r)
        documents=[]
        doc_ids=body.get('knowledge_ids',[])
        if not isinstance(doc_ids,list) or len(doc_ids)>100 or any(not isinstance(x,str) for x in doc_ids) or len(doc_ids)!=len(set(doc_ids)):raise ValueError('知识文件清单无效。')
        for doc_id in doc_ids:
            found=self.rows("SELECT d.* FROM rag_documents d JOIN rag_bases b ON b.id=d.kb_id WHERE d.id=? AND b.owner_id=? AND b.deleted=0 AND d.status NOT IN ('deleted','disabled')",(doc_id,user_id))
            if not found: raise ValueError('知识文件不存在或无权共享。')
            d=found[0]
            if addition and str(d.get('source_key') or '').startswith('team:'): raise ValueError('已有团队文件不计为新增内容。')
            documents.append({'id':d['id'],'name':d['name'],'body':base64.b64encode(bytes(d['body'])).decode(),'extracted':d['extracted']})
        result={'agent':agent,'resources':resources,'documents':documents}
        if len(json.dumps(result).encode())>20*1024*1024: raise ValueError('本次分享超过20MB，请减少文件。')
        return result
    def submit(self,user_id,body):
        tid=self.current_team(user_id,body.get('team_id'))['id']
        rid=body.get('release_id')
        release=None
        if rid:
            rows=self.rows('SELECT * FROM team_agent_releases WHERE id=? AND team_id=?',(rid,tid))
            if not rows: raise ValueError('企业智能体不存在。')
            release=rows[0];self.assert_access(user_id,release)
        package=self.package(user_id,body.get('agent_id',''),body,addition=bool(release))
        if not release and package['agent']['config'].get('_access_scope')=='only_you': raise ValueError('请先选择受邀成员或企业全员，再提交共享。')
        if release:
            previous=json.loads(release['package_json'])
            for field in ('resources','documents'):
                existing={x['id'] for x in previous[field]}
                package[field]=[x for x in package[field] if x['id'] not in existing]
        if release and not (package['resources'] or package['documents']): raise ValueError('请选择至少一项新增内容。')
        encoded=json.dumps(package)
        pending=self.rows("SELECT id,release_id,package_json FROM team_agent_requests WHERE team_id=? AND applicant_id=? AND source_id=? AND status='pending'",(tid,user_id,body.get('agent_id')))
        for item in pending:
            if item['release_id']==rid and item['package_json']==encoded: return self.request(user_id,item['id'])
        request_id=uuid.uuid4().hex
        with self.store._lock:
            self.store._conn.execute('INSERT INTO team_agent_requests(id,team_id,owner_id,applicant_id,source_id,release_id,package_json,created_at) VALUES (?,?,?,?,?,?,?,?)',(request_id,tid,release['owner_id'] if release else (self.rows('SELECT created_by FROM studio_teams WHERE id=?',(tid,))[0]['created_by'] if os.getenv('AGENTSCOPE_SHARE_OWNER_POLICY')=='team-owner' else user_id),user_id,body.get('agent_id'),rid,json.dumps(package),utc_now()));self.store._conn.commit()
        return self.request(user_id,request_id)
    def request(self,user_id,request_id,details=False):
        rows=self.rows('SELECT * FROM team_agent_requests WHERE id=?',(request_id,))
        if not rows: raise ValueError('审核申请不存在。')
        r=rows[0];role=self.member(user_id,r['team_id'])
        if user_id not in (r['owner_id'],r['applicant_id']) and role not in ('admin','owner'): raise ValueError('无权查看此审核申请。')
        package=json.loads(r.pop('package_json'));r['name']=package['agent']['name'];r['can_owner_review']=user_id==r['owner_id'];r['can_admin_review']=role in ('admin','owner');r['resources']=[{'id':x['id'],'kind':x['kind'],'name':x['name']} for x in package['resources']];r['documents']=[{'id':x['id'],'name':x['name']} for x in package['documents']]
        if details:
            agent=package['agent']
            if r['release_id']:
                agent=json.loads(self.rows('SELECT package_json FROM team_agent_releases WHERE id=?',(r['release_id'],))[0]['package_json'])['agent']
            r['agent']={'name':agent['name'],'content':agent['content'],'description':agent['config'].get('description','')}
            r['resources']=[{'id':x['id'],'kind':x['kind'],'name':x['name'],'content':x['content'],'description':x.get('config',{}).get('description','')} for x in package['resources']]
            r['documents']=[{'id':x['id'],'name':x['name'],'preview':(x.get('extracted') or '')[:8000],'truncated':len(x.get('extracted') or '')>8000} for x in package['documents']]
        return r
    def requests(self,user_id):
        rows=self.rows('SELECT r.id FROM team_agent_requests r JOIN studio_team_members m ON m.team_id=r.team_id WHERE m.user_id=? AND (r.owner_id=? OR r.applicant_id=? OR m.role IN (\'admin\',\'owner\')) ORDER BY r.created_at DESC',(user_id,user_id,user_id))
        return [self.request(user_id,r['id']) for r in rows]
    def review(self,user_id,request_id,role,decision):
        if role not in ('owner','admin') or decision not in ('approved','rejected'): raise ValueError('审核操作无效。')
        with self.store._lock:
            r=self.request(user_id,request_id)
            if r['status']!='pending': raise ValueError('该申请已处理。')
            if not r[f'can_{role}_review']: raise ValueError('没有对应的审核权限。')
            if r[f'{role}_vote']: raise ValueError('当前审核项已处理。')
            changed=self.store._conn.execute(f'UPDATE team_agent_requests SET {role}_vote=?,{role}_reviewer=? WHERE id=? AND status=\'pending\' AND {role}_vote IS NULL',(decision,user_id,request_id))
            if not changed.rowcount: raise ValueError('申请已发生变化，请刷新后重试。')
            current=self.rows('SELECT * FROM team_agent_requests WHERE id=?',(request_id,))[0]
            if decision=='rejected': self.store._conn.execute("UPDATE team_agent_requests SET status='rejected' WHERE id=?",(request_id,))
            elif current['owner_vote']=='approved' or current['admin_vote']=='approved':
                package=json.loads(current['package_json'])
                if current['release_id']:
                    old=self.rows('SELECT * FROM team_agent_releases WHERE id=?',(current['release_id'],))[0];shared=json.loads(old['package_json'])
                    # Append by source identity; edits to an existing resource are not new contributions.
                    added=0
                    for field in ('resources','documents'):
                        identities={x['id'] for x in shared[field]};new=[x for x in package[field] if x['id'] not in identities];shared[field].extend(new);added+=len(new)
                    if added: self.store._conn.execute('UPDATE team_agent_releases SET package_json=?,version=version+1 WHERE id=?',(json.dumps(shared),old['id']))
                else:
                    release_id=uuid.uuid4().hex
                    self.store._conn.execute('INSERT INTO team_agent_releases VALUES (?,?,?,?,?,1)',(release_id,current['team_id'],current['owner_id'],current['source_id'],json.dumps(package)))
                    self.store._conn.execute('UPDATE team_agent_requests SET release_id=? WHERE id=?',(release_id,request_id))
                self.store._conn.execute("UPDATE team_agent_requests SET status='approved' WHERE id=?",(request_id,))
            self.store._conn.commit()
        return self.request(user_id,request_id)
    def members(self,user_id,team_id):
        self.member(user_id,team_id)
        return self.rows('SELECT u.id,u.username,m.role FROM studio_team_members m JOIN users u ON u.id=m.user_id WHERE m.team_id=? ORDER BY u.username',(team_id,))
    def access_source(self,release):
        rows=self.rows("SELECT * FROM console_resources WHERE id=? AND kind='agent'",(release['source_id'],))
        if not rows: raise ValueError('共享已停止，源智能体不存在。')
        row=rows[0];row['config']=json.loads(row['config_json'])
        return row
    def can_access(self,user_id,release):
        try:
            self.member(user_id,release['team_id'])
            source=self.access_source(release)
        except ValueError: return False
        if source['user_id']==user_id: return True
        config=source['config']
        if config.get('_share_team_id',release['team_id'])!=release['team_id']: return False
        scope=config.get('_access_scope','team')
        if scope=='team': return True
        if scope!='invited': return False
        users=self.rows('SELECT username FROM users WHERE id=?',(user_id,))
        return bool(users and users[0]['username'].casefold() in {name.casefold() for name in config.get('_share_invites',[])})
    def assert_access(self,user_id,release):
        if not self.can_access(user_id,release): raise ValueError('你没有此智能体的访问权限，请联系分享者。')
    def share_settings(self,user_id,agent_id):
        # An installed profile is owned locally, but only its source owner or team admin manages access.
        try: agent=self.cap.get(user_id,agent_id)
        except ValueError: agent=self.profile(user_id,agent_id)
        release_id=agent['config'].get('_team_agent_id')
        if release_id:
            releases=self.rows('SELECT * FROM team_agent_releases WHERE id=?',(release_id,))
            if not releases: raise ValueError('企业智能体不存在。')
            release=releases[0];role=self.member(user_id,release['team_id']);source=self.access_source(release)
            team=self.current_team(user_id,release['team_id'])
            can_manage=user_id==source['user_id'] or role in ('owner','admin')
            if not can_manage: self.assert_access(user_id,release)
        else:
            source=agent;can_manage=True
            teams=self.teams(user_id)
            preferred=source['config'].get('_share_team_id')
            team=self.current_team(user_id,preferred) if teams else None
            releases=self.rows('SELECT * FROM team_agent_releases WHERE source_id=? AND team_id=?',(agent_id,team['id'])) if team else []
            release_id=releases[0]['id'] if releases else None
        config=source['config'];owner=source.get('user_id',user_id)
        owner_rows=self.rows('SELECT username FROM users WHERE id=?',(owner,))
        return {'access_scope':config.get('_access_scope','team' if release_id else 'only_you'),
                'share_invites':config.get('_share_invites',[]),'can_manage':can_manage,
                'owner_id':owner,'owner_name':owner_rows[0]['username'] if owner_rows else '',
                'current_user_id':user_id,'source_id':source['id'],'team':team,'release_id':release_id}
    def set_share_access(self,user_id,agent_id,body):
        agent=self.cap.get(user_id,agent_id)
        if agent['kind']!='agent': raise ValueError('仅支持智能体访问范围设置。')
        settings=self.share_settings(user_id,agent_id)
        if not settings['can_manage']: raise ValueError('仅智能体创建者或企业管理员可修改访问权限。')
        source=agent
        if agent['config'].get('_team_agent_id'):
            source=self.access_source(self.rows('SELECT * FROM team_agent_releases WHERE id=?',(agent['config']['_team_agent_id'],))[0])
        scope=body.get('access_scope','only_you')
        if scope not in ('only_you','invited','team'): raise ValueError('访问范围无效。')
        invites=body.get('share_invites',source['config'].get('_share_invites',[]))
        if not isinstance(invites,list) or len(invites)>100 or any(not isinstance(name,str) or not name.strip() or len(name.strip())>80 for name in invites): raise ValueError('邀请列表无效。')
        team=settings['team']
        if scope!='only_you' and not team: raise ValueError('请先加入企业团队。')
        if scope=='invited' and not invites: raise ValueError('请至少选择一位企业成员。')
        if invites:
            if not team: raise ValueError('请先加入企业团队。')
            known={row['username'].casefold():row['username'] for row in self.members(user_id,team['id'])}
            if any(name.strip().casefold() not in known for name in invites): raise ValueError('只能邀请当前企业内的成员。')
            invites=list(dict.fromkeys(known[name.strip().casefold()] for name in invites))
        config={**source['config'],'_access_scope':scope,'_share_invites':invites}
        if team: config['_share_team_id']=team['id']
        with self.store._lock:
            self.store._conn.execute('UPDATE console_resources SET config_json=?,updated_at=? WHERE id=? AND user_id=?',(json.dumps(config),utc_now(),source['id'],source.get('user_id',user_id)))
            self.store._conn.commit()
        return {**agent,'config':{**agent['config'],'_access_scope':scope,'_share_invites':invites}}
    def share_link(self,user_id,agent_id,body):
        agent=self.profile(user_id,agent_id)
        if not agent.get('builtin') and not agent['config'].get('_team_agent_id') and agent['config'].get('_access_scope')=='only_you': raise ValueError('请先选择受邀成员或企业全员，再复制分享链接。')
        if agent.get('builtin'):
            ids=body.get('skill_ids',[])
            if not isinstance(ids,list) or not ids or len(ids)>100 or any(not isinstance(x,str) for x in ids) or len(set(ids))!=len(ids): raise ValueError('请选择至少一项个人构建的技能。')
            if any(body.get(key) for key in ('mcp_ids','knowledge_ids','template_ids')): raise ValueError('平台智能体仅可分享个人技能和会话记忆。')
            memory_ids=body.get('memory_ids',[])
            if not isinstance(memory_ids,list) or len(memory_ids)>100 or any(not isinstance(item,str) for item in memory_ids) or len(set(memory_ids))!=len(memory_ids): raise ValueError('记忆清单无效。')
            memories=[]
            for memory_id in memory_ids:
                memory=self.cap.get(user_id,memory_id)
                if memory['kind']!='memory': raise ValueError('资源类型不匹配。')
                memories.append(memory)
            personal=[]
            for rid in ids:
                skill=self.cap.get(user_id,rid);config=skill.get('config',{})
                if skill['kind']!='skill' or skill.get('builtin') or config.get('package') or config.get('_team_resource') or config.get('source') in ('platform','builtin','anthropics') or config.get('origin')=='platform': raise ValueError('平台内置及团队技能不可作为个人技能分享。')
                personal.append(skill)
            team=self.current_team(user_id,body.get('team_id'))
            # Use a neutral skill carrier. Never snapshot the platform agent's private instructions.
            signature=uuid.uuid5(uuid.NAMESPACE_URL,json.dumps([agent_id,team['id'],sorted(personal,key=lambda item:item['id']),sorted(memories,key=lambda item:item['id'])],sort_keys=True)).hex
            carrier=next((item for item in self.cap.list(user_id,'agent') if item['config'].get('_personal_skill_share_key')==signature),None)
            if carrier is None:
                carrier=self.cap.save(user_id,{'kind':'agent','name':(agent['name']+' · 个人技能')[:100],'content':'你是个人技能助手，根据安装的个人技能帮助用户完成任务。','enabled':True,'config':{'avatar':'✦','description':'个人构建的技能合集','skill_ids':ids,'mcp_ids':[]}})
                config={**carrier['config'],'_personal_skill_share_key':signature}
                with self.store._lock:
                    self.store._conn.execute('UPDATE console_resources SET config_json=? WHERE id=? AND user_id=?',(json.dumps(config),carrier['id'],user_id));self.store._conn.commit()
            current_config=self.cap.get(user_id,carrier['id'])['config']
            scope=body.get('access_scope','team');invites=body.get('share_invites',[])
            if current_config.get('_access_scope')!=scope or current_config.get('_share_invites',[])!=invites:
                self.set_share_access(user_id,carrier['id'],{'access_scope':scope,'share_invites':invites})
            return self.share_link(user_id,carrier['id'],{'team_id':team['id'],'skill_ids':ids,'mcp_ids':[],'knowledge_ids':[],'memory_ids':memory_ids,'template_ids':[]})
        release_id=agent['config'].get('_team_agent_id')
        if release_id:
            release=self.rows('SELECT * FROM team_agent_releases WHERE id=?',(release_id,))
            if not release: raise ValueError('企业智能体不存在。')
            self.assert_access(user_id,release[0])
            return {'kind':'release','id':release_id,'status':'approved'}
        team=self.current_team(user_id,body.get('team_id'))
        releases=self.rows('SELECT r.id FROM team_agent_releases r LEFT JOIN team_agent_requests q ON q.release_id=r.id WHERE r.team_id=? AND r.source_id=? ORDER BY q.created_at DESC,r.id DESC LIMIT 1',(team['id'],agent_id))
        if releases: return {'kind':'release','id':releases[0]['id'],'status':'approved'}
        request=self.submit(user_id,{**body,'team_id':team['id'],'agent_id':agent_id})
        return {'kind':'request','id':request['id'],'status':request['status']}
    def resolve_share(self,user_id,request_id):
        rows=self.rows('SELECT * FROM team_agent_requests WHERE id=?',(request_id,))
        if not rows: raise ValueError('分享链接不存在。')
        request=rows[0];self.member(user_id,request['team_id'])
        result={'status':request['status'],'name':json.loads(request['package_json'])['agent']['name']}
        if request['status']=='approved':
            releases=self.rows('SELECT * FROM team_agent_releases WHERE id=? AND team_id=?',(request['release_id'],request['team_id']))
            if not releases: raise ValueError('企业智能体暂不可用。')
            result['agent']=self.install(user_id,releases[0])
        return result
    def _id(self,user_id,release_id,key): return uuid.uuid5(uuid.NAMESPACE_URL,f'xixi-team:{user_id}:{release_id}:{key}').hex
    def profiles(self,user_id):
        releases=self.rows('SELECT r.* FROM team_agent_releases r JOIN studio_team_members m ON m.team_id=r.team_id WHERE m.user_id=?',(user_id,))
        return [self.install(user_id,r) for r in releases if self.can_access(user_id,r)]
    def install(self,user_id,release):
        self.assert_access(user_id,release)
        package=json.loads(release['package_json']);rid=release['id'];now=utc_now();mapping={}
        with self.store._lock:
            for r in package['resources']:
                if r['kind']=='schedule':continue
                if r['kind']=='memory' and user_id==release['owner_id'] and self.rows('SELECT id FROM console_resources WHERE id=? AND user_id=?',(r['id'],user_id)):continue
                local_id=self._id(user_id,rid,r['id']);mapping[r['id']]=local_id
                config={**r.get('config',{}),'_team_resource':rid}
                self.store._conn.execute('INSERT OR IGNORE INTO console_resources VALUES (?,?,?,?,?,?,?,?,?)',(local_id,user_id,r['kind'],r['name'],r.get('content',''),int(r['enabled']),json.dumps(config),now,now))
                if r['kind']=='skill' and r.get('import_files'):
                    for item in r['import_files']:
                        self.store._conn.execute('INSERT OR IGNORE INTO skill_import_files VALUES (?,?,?,?)',(local_id,user_id,item['path'],base64.b64decode(item['data'])))
            if package['documents']:
                kb=self._id(user_id,rid,'knowledge')
                self.store._conn.execute("INSERT OR IGNORE INTO rag_bases(id,owner_id,name,description,created_at,updated_at) VALUES (?,?,?,?,?,?)",(kb,user_id,package['agent']['name']+' · 企业资料','团队审核通过的知识文件',now,now))
                for d in package['documents']:
                    did=self._id(user_id,rid,d['id']);self.store._conn.execute("INSERT OR IGNORE INTO rag_documents(id,kb_id,name,body,extracted,status,source_key,created_at,updated_at) VALUES (?,?,?,?,?,'queued',?,?,?)",(did,kb,d['name'],base64.b64decode(d['body']),d.get('extracted',''),f'team:{user_id}:{rid}:{d["id"]}',now,now))
            a=copy.deepcopy(package['agent']);aid=self._id(user_id,rid,'agent');cfg=a['config'];cfg.update(skill_ids=[mapping[x['id']] for x in package['resources'] if x['kind']=='skill'],mcp_ids=[mapping[x['id']] for x in package['resources'] if x['kind']=='mcp'],_team_agent_id=rid,_team_id=release['team_id'],_team_owner_id=release['owner_id'])
            local_skills=[item['id'] for item in self.cap.list(user_id,'skill') if item['config'].get('_agent_id')==aid and not item['config'].get('_team_resource')]
            cfg['skill_ids']=list(dict.fromkeys([*cfg['skill_ids'],*local_skills]))
            self.store._conn.execute('INSERT INTO console_resources VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,content=excluded.content,config_json=excluded.config_json,updated_at=excluded.updated_at',(aid,user_id,'agent',a['name'],a['content'],1,json.dumps(cfg),now,now));self.store._conn.commit()
        knowledge=getattr(getattr(self.cap,'runtime',None),'knowledge',None)
        if knowledge and package['documents']: knowledge.ready_event.set()
        return {**a,'id':aid,'builtin':False,'enabled':True,'config':cfg}
    def templates(self,user_id,release_id):
        release=self.rows('SELECT * FROM team_agent_releases WHERE id=?',(release_id,))
        if not release: raise ValueError('企业智能体不存在。')
        self.assert_access(user_id,release[0])
        return [r for r in json.loads(release[0]['package_json'])['resources'] if r['kind']=='schedule']
    def prepare_template(self,user_id,release_id,template_id):
        template=next((r for r in self.templates(user_id,release_id) if r['id']==template_id),None)
        if not template: raise ValueError('任务模板不存在。')
        self.install(user_id,self.rows('SELECT * FROM team_agent_releases WHERE id=?',(release_id,))[0])
        return {'kind':'schedule','name':template['name'],'content':template['content'],'enabled':False,'config':{**template['config'],'agent_id':self._id(user_id,release_id,'agent'),'model_id':'','skill_ids':[],'mcp_ids':[],'shop_ids':[]}}
