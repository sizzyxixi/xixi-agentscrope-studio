import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import httpx
from service.capabilities import ConsoleCapabilities
from service.runtime import AgentScopeRuntime
from service.store import StudioStore
from service.team_agents import TeamAgents

class TeamAgentRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from service import main
        self.main=main;self.temp=tempfile.TemporaryDirectory();folder=Path(self.temp.name)
        self.store=StudioStore(folder/'state.db',folder);self.cap=ConsoleCapabilities(self.store);self.runtime=AgentScopeRuntime(self.store);self.cap.runtime=self.runtime;self.runtime.capabilities=self.cap;self.team=TeamAgents(self.cap);self.cap.team_agents=self.team
        self.users={};self.headers={}
        for name in ('alice','bob','eve'):
            user,token=self.store.create_user(name+'qa','testing123');self.users[name]=user;self.headers[name]={'authorization':f'Bearer {token}'}
        self.patches=[patch.object(main,'runtime',self.runtime),patch.object(main,'capabilities',self.cap),patch.object(main,'team_agents',self.team)]
        for p in self.patches:p.start()
        self.client=httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url='http://test')
    async def asyncTearDown(self):
        await self.client.aclose()
        for p in reversed(self.patches):p.stop()
        self.store._conn.close();self.temp.cleanup()
    async def create_team(self):
        r=await self.client.post('/console/teams',headers=self.headers['alice'],json={'name':'Test Team'});self.assertEqual(r.status_code,200,r.text);tid=r.json()['team']['id']
        r=await self.client.post(f'/console/teams/{tid}/members',headers=self.headers['alice'],json={'username':'bobqa','role':'admin'});self.assertEqual(r.status_code,200,r.text);return tid
    async def test_cloned_expert_enters_initialized_chat_without_configuration(self):
        headers=self.headers['alice'];uid=self.users['alice'].id
        source=self.cap.agent(uid,'official-amazon')
        cloned=await self.client.post('/console/agents/official-amazon/clone',headers=headers,json={})
        self.assertEqual(cloned.status_code,200,cloned.text);agent=cloned.json()['agent']
        chat=await self.client.post(f"/console/agents/{agent['id']}/chat",headers=headers,json={})
        self.assertEqual(chat.status_code,200,chat.text);sid=chat.json()['session_id']
        initialized=self.cap.session_config(uid,sid)
        self.assertEqual(initialized['agent_id'],agent['id']);self.assertEqual(initialized['agent_prompt'],source['content'])
        self.assertEqual(self.store.list_messages(sid),[])
        repeated=await self.client.put(f'/console/sessions/{sid}/agent',headers=headers,json={'agent_id':agent['id']})
        self.assertEqual(repeated.status_code,200,repeated.text);self.assertEqual(self.cap.session_config(uid,sid),initialized)
        loaded=await self.client.get(f'/console/sessions/{sid}',headers=headers)
        self.assertEqual(loaded.status_code,200,loaded.text);self.assertEqual(loaded.json()['session']['agent_id'],agent['id'])
        self.assertEqual(self.cap.agent(uid,'official-amazon'),source)
    async def test_share_links_default_to_current_enterprise_and_remain_review_gated(self):
        tid=await self.create_team()
        current=await self.client.get('/console/teams',headers=self.headers['alice']);self.assertEqual(current.json()['current_team_id'],tid)
        agent=(await self.client.post('/console/agents/official-amazon/clone',headers=self.headers['alice'],json={})).json()['agent']
        body={'skill_ids':[],'mcp_ids':[],'knowledge_ids':[],'memory_ids':[],'template_ids':[]}
        response=await self.client.post(f"/console/agents/{agent['id']}/share-link",headers=self.headers['alice'],json=body)
        self.assertEqual(response.status_code,200,response.text);link=response.json();self.assertEqual(link['kind'],'request');self.assertEqual(link['status'],'pending')
        repeated=await self.client.post(f"/console/agents/{agent['id']}/share-link",headers=self.headers['alice'],json=body);self.assertEqual(repeated.json()['id'],link['id'])
        pending=await self.client.get(f"/console/agent-shares/{link['id']}",headers=self.headers['bob']);self.assertEqual(pending.json()['status'],'pending');self.assertNotIn('agent',pending.json())
        outside=await self.client.get(f"/console/agent-shares/{link['id']}",headers=self.headers['eve']);self.assertEqual(outside.status_code,400)
        self.team.review(self.users['alice'].id,link['id'],'owner','approved')
        approved=await self.client.get(f"/console/agent-shares/{link['id']}",headers=self.headers['bob']);self.assertEqual(approved.status_code,200,approved.text);self.assertEqual(approved.json()['status'],'approved');self.assertTrue(approved.json()['agent']['config']['_team_agent_id'])
        published=await self.client.post(f"/console/agents/{agent['id']}/share-link",headers=self.headers['alice'],json=body);self.assertEqual(published.json()['kind'],'release')
        public=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['eve'],json={});self.assertEqual(public.status_code,400);self.assertIn('个人构建',public.text)
    async def test_platform_shares_only_owned_personal_skills_and_never_platform_instructions(self):
        await self.create_team();uid=self.users['alice'].id
        skill=self.cap.save(uid,{'kind':'skill','name':'个人复盘技能','content':'Review sales and ask for missing figures.'})
        response=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['alice'],json={'skill_ids':[skill['id']]})
        self.assertEqual(response.status_code,200,response.text);self.assertEqual(response.json()['status'],'pending')
        request=self.team.request(uid,response.json()['id'],details=True);self.assertEqual([r['id'] for r in request['resources']],[skill['id']])
        self.assertEqual(request['agent']['content'],'你是个人技能助手，根据安装的个人技能帮助用户完成任务。')
        self.assertNotEqual(request['agent']['content'],self.cap.agent(uid,'official-amazon')['content'])
        repeated=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['alice'],json={'skill_ids':[skill['id']]})
        self.assertEqual(repeated.json()['id'],response.json()['id'])
        memory=self.cap.save(uid,{'kind':'memory','name':'当前会话背景','content':'Brand is LunaBloom.'})
        with_memory=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['alice'],json={'skill_ids':[skill['id']],'memory_ids':[memory['id']]})
        self.assertEqual(with_memory.status_code,200,with_memory.text)
        detail=self.team.request(uid,with_memory.json()['id'],details=True)
        self.assertEqual(next(item for item in detail['resources'] if item['kind']=='memory')['content'],'Brand is LunaBloom.')
        stolen=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['bob'],json={'skill_ids':[skill['id']],'memory_ids':[memory['id']]})
        self.assertEqual(stolen.status_code,400)
        for extra in ('mcp_ids','knowledge_ids','template_ids'):
            denied=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['alice'],json={'skill_ids':[skill['id']],extra:['private']})
            self.assertEqual(denied.status_code,400)
        outside=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['bob'],json={'skill_ids':[skill['id']]})
        self.assertEqual(outside.status_code,400)
        with self.store._lock:
            import json
            self.store._conn.execute('UPDATE console_resources SET config_json=? WHERE id=?',(json.dumps({'package':'official-platform'}),skill['id']));self.store._conn.commit()
        builtin=await self.client.post('/console/agents/official-amazon/share-link',headers=self.headers['alice'],json={'skill_ids':[skill['id']]})
        self.assertEqual(builtin.status_code,400)
    async def test_real_clone_release_expert_and_execution_scope(self):
        tid=await self.create_team();r=await self.client.post('/console/agents/official-amazon/clone',headers=self.headers['alice'],json={});self.assertEqual(r.status_code,200,r.text);agent=r.json()['agent'];self.assertFalse(agent.get('builtin',False))
        r=await self.client.post('/console/team-agent-requests',headers=self.headers['alice'],json={'agent_id':agent['id'],'team_id':tid,'skill_ids':[],'mcp_ids':[]});self.assertEqual(r.status_code,200,r.text);rid=r.json()['request']['id']
        detail=await self.client.get(f'/console/team-agent-requests/{rid}',headers=self.headers['bob']);self.assertEqual(detail.status_code,200);self.assertEqual(detail.json()['request']['agent']['content'],agent['content'])
        outside_detail=await self.client.get(f'/console/team-agent-requests/{rid}',headers=self.headers['eve']);self.assertEqual(outside_detail.status_code,400)
        r=await self.client.post(f'/console/team-agent-requests/{rid}/review',headers=self.headers['alice'],json={'role':'owner','decision':'approved'});self.assertEqual(r.status_code,200,r.text)
        agents=(await self.client.get('/console/agents',headers=self.headers['bob'])).json()['agents'];shared=[a for a in agents if a['config'].get('_team_agent_id')];self.assertEqual(len(shared),1)
        r=await self.client.get(f"/console/agents/{shared[0]['id']}/expert",headers=self.headers['bob']);self.assertEqual(r.status_code,200,r.text);self.assertEqual(r.json()['skills'],[])
        self.cap.set_chat_agent(self.users['bob'].id,'bob-chat',shared[0]['id'])
        self.assertEqual(self.cap.session_config(self.users['bob'].id,'bob-chat')['agent_id'],shared[0]['id'])
        skill=self.cap.save(self.users['alice'].id,{'kind':'skill','name':'New skill','content':'Analyze the shop'})
        req=self.team.submit(self.users['alice'].id,{'team_id':tid,'release_id':shared[0]['config']['_team_agent_id'],'agent_id':agent['id'],'skill_ids':[skill['id']]})
        self.team.review(self.users['bob'].id,req['id'],'admin','approved')
        choices=self.cap.chat_resource_options(self.users['bob'].id,shared[0]['id'],'bob-chat')
        self.assertEqual(len(choices['skill_ids']),1)
        self.cap.validate_turn_resources(self.users['bob'].id,'bob-chat',[choices['skill_ids'][0]['id']],'skill_ids')
        self.cap.refresh_platform_agent(self.users['bob'].id,'bob-chat')
        self.assertEqual(self.cap.session_config(self.users['bob'].id,'bob-chat')['agent_config']['skill_ids'],[choices['skill_ids'][0]['id']])
        outside=(await self.client.get('/console/agents',headers=self.headers['eve'])).json()['agents'];self.assertFalse(any(a['config'].get('_team_agent_id') for a in outside))
        r=await self.client.put(f"/console/resources/{shared[0]['id']}",headers=self.headers['bob'],json={**shared[0],'content':'bypass'});self.assertEqual(r.status_code,400)
    async def test_invited_access_and_revocation_apply_to_existing_installs_and_links(self):
        tid=await self.create_team()
        clara,token=self.store.create_user('claraqa','testing123');clara_headers={'authorization':f'Bearer {token}'}
        self.team.add_member(self.users['alice'].id,tid,'claraqa','member')
        headers=self.headers['alice']
        agent=(await self.client.post('/console/agents/official-amazon/clone',headers=headers,json={})).json()['agent']
        aid=agent['id']
        response=await self.client.put(f'/console/agents/{aid}/access',headers=headers,json={'access_scope':'team','share_invites':[]});self.assertEqual(response.status_code,200,response.text)
        link=(await self.client.post(f'/console/agents/{aid}/share-link',headers=headers,json={})).json()
        self.team.review(self.users['alice'].id,link['id'],'owner','approved')
        bob_agent=self.team.profiles(self.users['bob'].id)[0];clara_agent=self.team.profiles(clara.id)[0]
        self.cap.set_chat_agent(self.users['bob'].id,'existing-shared-chat',bob_agent['id'])
        members=await self.client.get(f'/console/teams/{tid}/members',headers=headers)
        self.assertEqual({member['username'] for member in members.json()['members']},{'aliceqa','bobqa','claraqa'})
        outside=await self.client.get(f'/console/teams/{tid}/members',headers=self.headers['eve']);self.assertEqual(outside.status_code,400)
        invalid=await self.client.put(f'/console/agents/{aid}/access',headers=headers,json={'access_scope':'invited','share_invites':['eveqa']});self.assertEqual(invalid.status_code,400)
        chosen=await self.client.put(f'/console/agents/{aid}/access',headers=headers,json={'access_scope':'invited','share_invites':['CLARAQA','claraqa']});self.assertEqual(chosen.status_code,200,chosen.text)
        self.assertEqual(chosen.json()['agent']['config']['_share_invites'],['claraqa'])
        self.assertEqual(self.team.profiles(self.users['bob'].id),[])
        self.assertEqual(len(self.team.profiles(clara.id)),1)
        denied=await self.client.get(f"/console/agent-shares/{link['id']}",headers=self.headers['bob']);self.assertEqual(denied.status_code,400)
        denied=await self.client.post(f"/console/agents/{bob_agent['id']}/chat",headers=self.headers['bob'],json={});self.assertEqual(denied.status_code,400)
        with self.assertRaises(ValueError):self.cap.refresh_platform_agent(self.users['bob'].id,'existing-shared-chat')
        member_change=await self.client.put(f"/console/agents/{clara_agent['id']}/access",headers=clara_headers,json={'access_scope':'team','share_invites':[]});self.assertEqual(member_change.status_code,400)
        # Team admins can manage access, but their role alone does not grant chat access.
        private=await self.client.put(f"/console/agents/{bob_agent['id']}/access",headers=self.headers['bob'],json={'access_scope':'only_you','share_invites':[]});self.assertEqual(private.status_code,200,private.text)
        self.assertEqual(self.team.profiles(clara.id),[])
        private_link=await self.client.post(f'/console/agents/{aid}/share-link',headers=headers,json={});self.assertEqual(private_link.status_code,400)
        with self.assertRaises(ValueError):self.team.templates(clara.id,clara_agent['config']['_team_agent_id'])
        settings=await self.client.get(f'/console/agents/{aid}/share-settings',headers=headers)
        self.assertEqual(settings.json()['access_scope'],'only_you');self.assertTrue(settings.json()['can_manage'])
        self.assertEqual(len(self.team.members(self.users['alice'].id,tid)),3)

    async def test_team_memory_routes_keep_pending_summaries_out_of_agent_context(self):
        await self.create_team();uid=self.users['alice'].id
        agent=self.cap.save(uid,{'kind':'agent','name':'Shared helper','content':'Help with store tasks.','config':{}})
        private=await self.client.get(f"/console/agents/{agent['id']}/team-memory",headers=self.headers['alice'])
        self.assertFalse(private.json()['visible'])
        self.team.set_share_access(uid,agent['id'],{'access_scope':'team'})
        submitted=await self.client.post(f"/console/agents/{agent['id']}/team-memory",headers=self.headers['alice'],json={'content':'Confirm the ingredient source.'})
        self.assertEqual(submitted.status_code,200,submitted.text);self.assertEqual(submitted.json()['summaries'],[])
        request_id=submitted.json()['requests'][0]['id']
        self.store.ensure_session('team-memory-chat',uid)
        self.cap.set_chat_agent(uid,'team-memory-chat',agent['id'])
        self.assertNotIn('Confirm the ingredient source.',self.cap.context(uid,'hello','team-memory-chat',include_knowledge=False))
        denied=await self.client.post(f"/console/agents/{agent['id']}/team-memory/{request_id}/review",headers=self.headers['eve'],json={'decision':'approved'})
        self.assertEqual(denied.status_code,400)
        approved=await self.client.post(f"/console/agents/{agent['id']}/team-memory/{request_id}/review",headers=self.headers['alice'],json={'decision':'approved'})
        self.assertEqual(approved.status_code,200,approved.text)
        self.assertEqual(approved.json()['summaries'][0]['content'],'Confirm the ingredient source.')
        self.store.ensure_session('team-memory-chat',uid)
        self.cap.set_chat_agent(uid,'team-memory-chat',agent['id'])
        self.assertIn('Confirm the ingredient source.',self.cap.context(uid,'hello','team-memory-chat',include_knowledge=False))

    async def test_task_editor_detail_read_is_scoped_to_owner(self):
        task=self.cap.save(self.users['alice'].id,{'kind':'schedule','name':'日报','content':'经营分析','config':{'frequency':'daily','next_run':'2099-01-01T08:00:00+08:00'}})
        path=f"/console/resources/{task['id']}"
        detail=await self.client.get(path,headers=self.headers['alice']);self.assertEqual(detail.status_code,200,detail.text)
        self.assertEqual(detail.json()['resource']['name'],'日报');self.assertIn('revision',detail.json()['resource'])
        denied=await self.client.get(path,headers=self.headers['bob']);self.assertEqual(denied.status_code,404)

    async def test_archive_is_durable_and_share_requires_team_membership(self):
        tid=await self.create_team();self.store.ensure_session('session',self.users['alice'].id);self.store.add_message('session','user','Original')
        r=await self.client.put('/console/sessions/session',headers=self.headers['alice'],json={'archived':True});self.assertEqual(r.status_code,200,r.text)
        listed=(await self.client.get('/sessions?summary=true',headers=self.headers['alice'])).json()['sessions'];self.assertTrue(listed[0]['archived'])
        r=await self.client.post('/console/conversation-shares',headers=self.headers['alice'],json={'team_id':tid,'title':'Snapshot','messages':[{'role':'user','content':'Original'},{'role':'system','content':'private instructions'}]});self.assertEqual(r.status_code,200,r.text);sid=r.json()['id']
        shared=await self.client.get(f'/console/conversation-shares/{sid}',headers=self.headers['bob']);self.assertEqual(shared.status_code,200);self.assertEqual(shared.json()['messages'],[{'role':'user','content':'Original'}])
        outside=await self.client.get(f'/console/conversation-shares/{sid}',headers=self.headers['eve']);self.assertEqual(outside.status_code,400)
    async def test_session_pins_require_ownership_and_block_changes_during_a_run(self):
        import asyncio
        headers=self.headers['alice'];uid=self.users['alice'].id
        skill=self.cap.save(uid,{'kind':'skill','name':'Pinned rule','content':'Keep 15% margin','config':{}})
        path='/console/sessions/pin-route/pinned-skill'
        saved=await self.client.put(path,headers=headers,json={'skill_id':skill['id'],'agent_id':'main'})
        self.assertEqual(saved.status_code,200,saved.text)
        self.assertEqual(saved.json()['skill']['id'],skill['id'])
        loaded=await self.client.get(path,headers=headers)
        self.assertEqual(loaded.json()['skill']['id'],skill['id'])
        denied=await self.client.get(path,headers=self.headers['bob'])
        self.assertEqual(denied.status_code,404)
        lock=self.runtime.session_locks.setdefault('pin-route',asyncio.Lock())
        await lock.acquire()
        try:
            blocked=await self.client.put(path,headers=headers,json={'skill_id':None})
            self.assertEqual(blocked.status_code,409)
        finally:lock.release()
        removed=await self.client.put(path,headers=headers,json={'skill_id':None})
        self.assertEqual(removed.status_code,200,removed.text)
        self.assertIsNone(removed.json()['skill'])

