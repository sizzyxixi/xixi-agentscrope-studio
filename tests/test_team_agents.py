import json
import sqlite3
import threading
import unittest
from service.team_agents import TeamAgents

class Store:
    def __init__(self):
        self._lock=threading.RLock();self._conn=sqlite3.connect(':memory:');self._conn.row_factory=sqlite3.Row
        self._conn.executescript('''
        CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT);
        CREATE TABLE console_resources(id TEXT PRIMARY KEY,user_id TEXT,kind TEXT,name TEXT,content TEXT,enabled INTEGER,config_json TEXT,created_at TEXT,updated_at TEXT);
        CREATE TABLE rag_bases(id TEXT PRIMARY KEY,owner_id TEXT,name TEXT,description TEXT,enabled INTEGER DEFAULT 1,deleted INTEGER DEFAULT 0,created_at TEXT,updated_at TEXT);
        CREATE TABLE rag_documents(id TEXT PRIMARY KEY,kb_id TEXT,name TEXT,body BLOB,extracted TEXT,status TEXT,source_key TEXT UNIQUE,created_at TEXT,updated_at TEXT);
        ''')
        self._conn.executemany('INSERT INTO users VALUES (?,?)',[(x,x) for x in ('alice','bob','clara','eve')]);self._conn.commit()
class Cap:
    def __init__(self): self.store=Store()
    def list(self,uid,kind):
        return [self.get(uid,r['id']) for r in self.store._conn.execute('SELECT id FROM console_resources WHERE user_id=? AND kind=?',(uid,kind))]
    def get(self,uid,rid):
        r=self.store._conn.execute('SELECT * FROM console_resources WHERE id=? AND user_id=?',(rid,uid)).fetchone()
        if not r: raise ValueError('无权访问')
        r=dict(r);r['config']=json.loads(r.pop('config_json'));return r
    def agent(self,uid,aid):return self.get(uid,aid)
    def save(self,uid,body,resource_id=None):
        rid=resource_id or 'cloned-agent';self.store._conn.execute('INSERT INTO console_resources VALUES (?,?,?,?,?,?,?,?,?)',(rid,uid,body['kind'],body['name'],body.get('content',''),int(body.get('enabled',True)),json.dumps(body.get('config',{})),'now','now'));self.store._conn.commit();return self.get(uid,rid)

class TeamAgentTests(unittest.TestCase):
    def setUp(self):
        self.cap=Cap();self.s=TeamAgents(self.cap);self.t=self.s.create('alice','企业A')['id']
        self.s.add_member('alice',self.t,'bob','admin');self.s.add_member('alice',self.t,'clara','member')
        self.cap.save('alice',{'kind':'skill','name':'复盘','content':'original skill'},'skill')
        self.cap.save('alice',{'kind':'mcp','name':'数据','content':'connector','config':{'url':'https://secret.example/path?token=PRIVATE','headers':{'Authorization':'PRIVATE'},'env':{'TOKEN':'PRIVATE'}}},'mcp')
        self.cap.save('alice',{'kind':'memory','name':'偏好.md','content':'initial memory'},'memory')
        self.cap.save('alice',{'kind':'schedule','name':'日报','content':'report','config':{'agent_id':'agent','model_id':'private-model','shop_ids':['private-shop'],'mcp_ids':['mcp'],'timezone':'Asia/Shanghai','frequency':'daily','time':'09:00'}},'schedule')
        self.cap.save('alice',{'kind':'agent','name':'经营专家','content':'trusted prompt','config':{'skill_ids':['skill'],'mcp_ids':['mcp'],'avatar':'✦'}},'agent')
        self.cap.store._conn.execute("INSERT INTO rag_bases(id,owner_id,name,description) VALUES ('kb','alice','商品资料','')")
        self.cap.store._conn.execute("INSERT INTO rag_documents(id,kb_id,name,body,extracted,status) VALUES ('doc','kb','产品手册.pdf',?,'parsed','ready')",(b'original bytes',));self.cap.store._conn.commit()
    def tearDown(self):self.cap.store._conn.close()
    def submit(self):return self.s.submit('alice',{'team_id':self.t,'agent_id':'agent','memory_ids':['memory'],'template_ids':['schedule'],'knowledge_ids':['doc']})['id']
    def publish(self):
        rid=self.submit();self.s.review('alice',rid,'owner','approved');return self.s.rows('SELECT * FROM team_agent_releases')[0]
    def test_single_approval_or_rejection_and_membership_are_required(self):
        rid=self.submit()
        with self.assertRaises(ValueError):self.s.review('clara',rid,'admin','approved')
        with self.assertRaises(ValueError):self.s.review('bob',rid,'owner','approved')
        with self.assertRaises(ValueError):self.s.request('eve',rid)
        # Owner alone can publish
        self.s.review('alice',rid,'owner','approved');self.assertEqual(len(self.s.profiles('clara')),1);self.assertEqual(self.s.profiles('eve'),[])
        with self.assertRaises(ValueError):self.s.review('bob',rid,'admin','approved')
        # Admin alone can also publish a separate request
        self.cap.save('alice',{'kind':'agent','name':'另一个专家','content':'other','config':{}},'agent2')
        rid2=self.s.submit('alice',{'team_id':self.t,'agent_id':'agent2'})['id']
        self.s.review('bob',rid2,'admin','approved');self.assertEqual(len(self.s.profiles('clara')),2);self.assertEqual(self.s.profiles('eve'),[])
    def test_credentials_are_removed_and_files_are_snapshotted(self):
        release=self.publish();package=json.loads(release['package_json'])
        self.assertNotIn('PRIVATE',release['package_json']);self.assertNotIn('private-model',release['package_json']);self.assertNotIn('private-shop',release['package_json'])
        self.assertEqual(package['documents'][0]['name'],'产品手册.pdf')
        agent=self.s.profiles('clara')[0];mcp=self.cap.get('clara',agent['config']['mcp_ids'][0]);self.assertFalse(mcp['enabled']);self.assertTrue(mcp['config']['needs_setup'])
        self.assertEqual(self.cap.store._conn.execute("SELECT COUNT(*) FROM console_resources WHERE user_id='clara' AND kind='schedule'").fetchone()[0],0)
        template=self.s.prepare_template('clara',release['id'],'schedule');self.assertFalse(template['enabled']);self.assertEqual(template['config']['shop_ids'],[]);self.assertEqual(template['config']['model_id'],'')
        self.assertEqual(len(self.s.expert('clara',agent['id'])['mcps']),1)
        with self.assertRaises(ValueError):self.s.templates('eve',release['id'])
    def test_template_preserves_monthly_recurrence_and_installs_own_agent(self):
        self.cap.store._conn.execute("UPDATE console_resources SET config_json=? WHERE id='schedule'",(json.dumps({'frequency':'monthly','month_days':[1,15],'timezone':'Asia/Shanghai','time':'09:00','start_at':'2000-01-01','end_date':'2000-12-31','model_id':'private-model'}),));self.cap.store._conn.commit()
        release=self.publish()
        draft=self.s.prepare_template('clara',release['id'],'schedule')
        self.assertEqual(draft['config']['month_days'],[1,15]);self.assertNotIn('start_at',draft['config']);self.assertNotIn('end_date',draft['config'])
        agent=self.cap.get('clara',draft['config']['agent_id']);self.assertEqual(agent['kind'],'agent');self.assertFalse(draft['enabled'])
    def test_memory_and_existing_resources_are_never_overwritten(self):
        release=self.publish();first=self.s.profiles('clara')[0];mem=self.cap.list('clara','memory')[0]
        self.cap.store._conn.execute("UPDATE console_resources SET content='personal evolution' WHERE id=?",(mem['id'],));self.cap.store._conn.commit()
        with self.assertRaises(ValueError):self.s.submit('alice',{'team_id':self.t,'release_id':release['id'],'agent_id':'agent','skill_ids':['skill']})
        self.cap.save('alice',{'kind':'skill','name':'新技能','content':'new'},'new-skill')
        req=self.s.submit('alice',{'team_id':self.t,'release_id':release['id'],'agent_id':'agent','skill_ids':['new-skill']})['id']
        self.s.review('bob',req,'admin','approved');updated=self.s.profiles('clara')[0]
        self.assertEqual(first['id'],updated['id']);self.assertEqual(len(updated['config']['skill_ids']),2);self.assertEqual(self.cap.get('clara',mem['id'])['content'],'personal evolution')
        with self.assertRaises(ValueError):self.s.submit('clara',{'team_id':self.t,'release_id':release['id'],'agent_id':updated['id'],'skill_ids':updated['config']['skill_ids']})
    def test_rejection_and_cross_account_resource_ownership(self):
        with self.assertRaises(ValueError):self.s.package('clara','agent',{'memory_ids':['memory']})
        rid=self.submit();self.s.review('bob',rid,'admin','rejected');self.assertEqual(self.s.profiles('clara'),[])
        with self.assertRaises(ValueError):self.s.review('alice',rid,'owner','approved')
    def test_member_cannot_grant_admin_role(self):
        with self.assertRaises(ValueError):self.s.add_member('clara',self.t,'eve','admin')
        with self.assertRaises(ValueError):self.s.add_member('bob',self.t,'eve','admin')
        self.s.add_member('bob',self.t,'eve','member');self.assertEqual(self.s.member('eve',self.t),'member')

    def test_team_memory_is_hidden_for_private_agents_and_never_uses_personal_snapshots(self):
        self.assertFalse(self.s.expert('alice','agent')['team_memory']['visible'])
        self.publish()
        shared=self.s.profiles('clara')[0]
        state=self.s.expert('clara',shared['id'])['team_memory']
        self.assertTrue(state['visible']);self.assertEqual(state['summaries'],[])
        self.assertFalse(state['can_review'])
        self.assertEqual(len(self.cap.list('clara','memory')),1)

    def test_member_team_memory_requires_admin_approval_and_is_idempotent(self):
        self.publish();shared=self.s.profiles('clara')[0];admin=self.s.profiles('bob')[0]
        proposed=self.s.team_memory.submit('clara',shared['id'],'Check INCI before writing ingredients.')
        self.assertEqual(proposed['summaries'],[]);self.assertEqual(len(proposed['requests']),1)
        request_id=proposed['requests'][0]['id']
        repeated=self.s.team_memory.submit('clara',shared['id'],'Check INCI before writing ingredients.')
        self.assertEqual(repeated['requests'][0]['id'],request_id)
        with self.assertRaises(ValueError):self.s.team_memory.review('clara',shared['id'],request_id,'approved')
        approved=self.s.team_memory.review('bob',admin['id'],request_id,'approved')
        self.assertEqual(approved['summaries'][0]['content'],'Check INCI before writing ingredients.')
        self.assertEqual(self.s.team_memory.get('clara',shared['id'])['requests'],[])
        with self.assertRaises(ValueError):self.s.team_memory.review('bob',admin['id'],request_id,'approved')
        self.assertEqual(len(self.s.team_memory.get('clara',shared['id'])['summaries']),1)

    def test_rejection_and_revocation_never_write_team_memory(self):
        self.publish();shared=self.s.profiles('clara')[0]
        request=self.s.team_memory.submit('clara',shared['id'],'Unverified rule')['requests'][0]
        self.s.team_memory.review('alice','agent',request['id'],'rejected','Please provide a source.')
        state=self.s.team_memory.get('clara',shared['id'])
        self.assertEqual(state['summaries'],[]);self.assertEqual(state['requests'][0]['status'],'rejected')
        self.assertEqual(state['requests'][0]['note'],'Please provide a source.')
        with self.assertRaises(ValueError):self.s.team_memory.get('eve',shared['id'])
        with self.assertRaises(ValueError):self.s.team_memory.submit('clara',shared['id'],'')
        pending=self.s.team_memory.submit('clara',shared['id'],'Another rule')['requests'][0]
        with self.cap.store._lock:
            config=self.cap.get('alice','agent')['config'];config['_access_scope']='only_you'
            self.cap.store._conn.execute("UPDATE console_resources SET config_json=? WHERE id='agent'",(json.dumps(config),));self.cap.store._conn.commit()
        self.assertFalse(self.s.team_memory.get('alice','agent')['visible'])
        with self.assertRaises(ValueError):self.s.team_memory.review('alice','agent',pending['id'],'approved')
        self.assertEqual(self.s.rows('SELECT * FROM team_memories'),[])

if __name__=='__main__':unittest.main()
