#!/usr/bin/env python3
"""Verify skill imports and per-chat pins using disposable accounts; no model calls."""
import argparse
import base64
import io
import json
import secrets
import subprocess
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode
import zipfile


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--base',required=True);parser.add_argument('--backend-container',required=True);args=parser.parse_args()
    users=[];sessions=[]
    def request(path,method='GET',data=None,token=None,expected=200):
        headers={'content-type':'application/json'}
        if token:headers['authorization']='Bearer '+token
        body=json.dumps(data).encode() if data is not None else None
        try:response=urlopen(Request(args.base+path,data=body,headers=headers,method=method),timeout=40)
        except HTTPError as error:response=error
        value=json.loads(response.read())
        if response.status!=expected:raise RuntimeError('Unexpected status '+str(response.status)+' for '+method+' '+path+' detail='+str(value.get('detail',''))[:300])
        return value
    try:
        request('/api/console/teams',expected=401)
        for _ in range(2):
            result=request('/api/auth/register','POST',{'username':'AgentReleaseCheck'+secrets.token_hex(5),'password':secrets.token_urlsafe(24)})
            users.append({'id':result['user']['id'],'token':result['token']})
        token=users[0]['token']
        agent=request('/api/console/resources','POST',{'kind':'agent','name':'Release verification agent','content':'Follow verified business rules.','config':{'skill_ids':[]}},token)['resource']
        for _ in range(2):sessions.append(request('/api/console/agents/'+agent['id']+'/chat','POST',{},token)['session_id'])
        first=request('/api/console/skills/import','POST',{'agent_id':agent['id'],'session_id':sessions[0],'filename':'margin.md','data':base64.b64encode(b'# Margin rule\nKeep at least 15% margin.').decode()},token)['resource']
        archive=io.BytesIO()
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as bundle:
            bundle.writestr('package/SKILL.md','# Short replies\nRead references/style.md.');bundle.writestr('package/references/style.md','Use short sentences.')
        second=request('/api/console/skills/import','POST',{'agent_id':agent['id'],'session_id':sessions[1],'filename':'style.zip','data':base64.b64encode(archive.getvalue()).decode()},token)['resource']
        path='/api/console/skills/'+second['id']
        assert 'references/style.md' in request(path+'/files',token=token)['files']
        assert request(path+'/read?'+urlencode({'path':'references/style.md'}),token=token)['content']=='Use short sentences.'
        print('PASS Markdown and ZIP imports retain companion files',flush=True)
        for sid,skill in zip(sessions,(first,second)):
            pin='/api/console/sessions/'+sid+'/pinned-skill'
            request(pin,'PUT',{'agent_id':agent['id'],'skill_id':skill['id']},token)
            assert request(pin,token=token)['skill']['id']==skill['id']
            request(pin,token=users[1]['token'],expected=404)
        pin='/api/console/sessions/'+sessions[0]+'/pinned-skill'
        request(pin,'PUT',{'agent_id':agent['id'],'skill_id':second['id']},token)
        request(pin,'PUT',{'agent_id':agent['id'],'skill_id':None},token)
        assert request(pin,token=token)['skill'] is None
        assert request('/api/console/sessions/'+sessions[1]+'/pinned-skill',token=token)['skill']['id']==second['id']
        request('/api/console/agents/'+agent['id']+'/expert',token=token)
        request('/api/console/agents/'+agent['id']+'/team-memory',token=token)
        request('/api/console/sessions/'+sessions[0],'PUT',{'archived':True},token)
        print('PASS isolated session pins, replacement, unpinning, ownership, expert and archive APIs',flush=True)
        print('AGENT_EXPERIENCE_ACCEPTANCE_SUCCESS',flush=True)
    finally:
        for sid in sessions:
            try:request('/api/console/sessions/'+sid,'DELETE',token=users[0]['token'])
            except Exception:pass
        cleanup="""
import json,sys
from service.store import StudioStore
store=StudioStore()
try:
 for uid in json.load(sys.stdin):
  owner=store._conn.execute('SELECT username FROM users WHERE id=?',(uid,)).fetchone()
  if not owner or not owner['username'].startswith('AgentReleaseCheck'):raise RuntimeError('Refusing unexpected cleanup target')
  for table in ('skill_import_files','console_resources','auth_tokens','user_onboarding','skill_market_users','model_settings'):
   store._conn.execute('DELETE FROM '+table+' WHERE user_id=?',(uid,))
  store._conn.execute('DELETE FROM users WHERE id=?',(uid,))
 store._conn.commit()
 print('PASS disposable agent acceptance accounts cleaned up')
finally:store._conn.close()
"""
        if users:subprocess.run(['docker','exec','-i',args.backend_container,'python','-c',cleanup],input=json.dumps([user['id'] for user in users]).encode(),check=True)
if __name__=='__main__':main()
