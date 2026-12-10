"""Approved team memory is separate from personal memory and share snapshots."""
from __future__ import annotations
import uuid
from .store import utc_now

class TeamMemory:
    def __init__(self, agents):
        self.agents, self.store = agents, agents.store
        with self.store._lock:
            self.store._conn.executescript('''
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
            ''')
            self.store._conn.commit()

    def context(self, user_id, agent_id):
        try:
            agent=self.agents.cap.get(user_id,agent_id)
            if agent['kind']!='agent': raise ValueError('资源类型不匹配。')
        except ValueError:
            agent=self.agents.profile(user_id,agent_id)
        cfg=agent.get('config',{})
        release_id=cfg.get('_team_agent_id')
        release=None
        if release_id:
            releases=self.agents.rows('SELECT * FROM team_agent_releases WHERE id=?',(release_id,))
            if not releases: return None
            release=releases[0]
            self.agents.assert_access(user_id,release)
            source=self.agents.access_source(release)
            team_id=release['team_id']
        else:
            # A platform identity alone never grants access to an enterprise's memory.
            if agent.get('builtin'): return None
            rows=self.agents.rows("SELECT * FROM console_resources WHERE id=? AND user_id=? AND kind='agent'",(agent_id,user_id))
            if not rows: return None
            source={**rows[0],'config':cfg}
            releases=self.agents.rows('SELECT * FROM team_agent_releases WHERE source_id=?',(agent_id,))
            team_id=cfg.get('_share_team_id') or (releases[0]['team_id'] if releases else None)
            if not team_id: return None
            release=next((item for item in releases if item['team_id']==team_id),None)
        scope=source['config'].get('_access_scope','team' if release else 'only_you')
        if scope not in ('team','invited'): return None
        role=self.agents.member(user_id,team_id)
        return {'team_id':team_id,'source_id':source['id'],'can_review':role in ('admin','owner')}

    def get(self, user_id, agent_id):
        context=self.context(user_id,agent_id)
        if not context: return {'visible':False,'can_review':False,'summaries':[],'requests':[]}
        team_id,source_id=context['team_id'],context['source_id']
        summaries=self.agents.rows('SELECT id,content,created_at FROM team_memories WHERE team_id=? AND source_id=? ORDER BY created_at DESC,id DESC LIMIT 100',(team_id,source_id))
        condition="r.status='pending'" if context['can_review'] else "r.applicant_id=? AND r.status IN ('pending','rejected')"
        args=(team_id,source_id) if context['can_review'] else (team_id,source_id,user_id)
        requests=self.agents.rows(f"SELECT r.id,r.content,r.applicant_id,r.status,r.note,r.created_at,u.username AS applicant_name FROM team_memory_requests r JOIN users u ON u.id=r.applicant_id WHERE r.team_id=? AND r.source_id=? AND {condition} ORDER BY r.created_at DESC,r.id DESC LIMIT 100",args)
        return {'visible':True,'can_review':context['can_review'],'summaries':summaries,'requests':requests}

    def submit(self, user_id, agent_id, content):
        context=self.context(user_id,agent_id)
        if not context: raise ValueError('私有智能体不支持团队记忆。')
        if not isinstance(content,str) or not content.strip() or len(content.strip())>2000: raise ValueError('记忆摘要需为1–2000个字符。')
        content=content.strip()
        with self.store._lock:
            existing=self.agents.rows("SELECT id FROM team_memory_requests WHERE team_id=? AND source_id=? AND applicant_id=? AND content=? AND status='pending'",(context['team_id'],context['source_id'],user_id,content))
            if not existing:
                self.store._conn.execute('INSERT INTO team_memory_requests(id,team_id,source_id,content,applicant_id,created_at) VALUES (?,?,?,?,?,?)',(uuid.uuid4().hex,context['team_id'],context['source_id'],content,user_id,utc_now()))
                self.store._conn.commit()
        return self.get(user_id,agent_id)

    def review(self, user_id, agent_id, request_id, decision, note=''):
        if decision not in ('approved','rejected'): raise ValueError('审批操作无效。')
        if not isinstance(note,str) or len(note.strip())>500: raise ValueError('审批意见最多500个字符。')
        with self.store._lock:
            context=self.context(user_id,agent_id)
            if not context or not context['can_review']: raise ValueError('仅团队管理员可以审批。')
            rows=self.agents.rows('SELECT * FROM team_memory_requests WHERE id=? AND team_id=? AND source_id=?',(request_id,context['team_id'],context['source_id']))
            if not rows: raise ValueError('申请不存在或无权访问。')
            request=rows[0]
            if request['status']!='pending': raise ValueError('该申请已处理，请刷新。')
            now=utc_now()
            try:
                changed=self.store._conn.execute("UPDATE team_memory_requests SET status=?,reviewer_id=?,note=?,reviewed_at=? WHERE id=? AND status='pending'",(decision,user_id,note.strip(),now,request_id))
                if not changed.rowcount: raise ValueError('该申请已处理，请刷新。')
                if decision=='approved':
                    self.store._conn.execute('INSERT INTO team_memories(id,team_id,source_id,content,request_id,created_at) VALUES (?,?,?,?,?,?)',(uuid.uuid4().hex,context['team_id'],context['source_id'],request['content'],request_id,now))
                self.store._conn.commit()
            except Exception:
                self.store._conn.rollback()
                raise
        return self.get(user_id,agent_id)
