import base64
import io
import tempfile
import unittest
import zipfile
from pathlib import Path
from service.store import StudioStore
from service.capabilities import ConsoleCapabilities
from service.team_agents import TeamAgents
from service.skill_imports import parse_skill

class SkillImportTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();root=Path(self.temp.name)
        self.store=StudioStore(root/'state.db',root);self.cap=ConsoleCapabilities(self.store)
        self.user,_=self.store.create_user('skillimporter','testing123');self.other,_=self.store.create_user('skillreader','testing456')
    def tearDown(self):self.store._conn.close();self.temp.cleanup()
    def archive(self,files):
        output=io.BytesIO()
        with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as archive:
            for path,content in files.items():archive.writestr(path,content)
        return output.getvalue()
    def import_skill(self,data,name='listing.zip',agent='main',session=None):
        return self.cap.skill_imports.import_file(self.user.id,agent,name,base64.b64encode(data).decode(),session)
    def test_markdown_import_binds_to_current_custom_agent_and_session(self):
        agent=self.cap.save(self.user.id,{'kind':'agent','name':'My agent','content':'Help with listings','config':{}})
        self.store.ensure_session('import-chat',self.user.id);self.cap.set_chat_agent(self.user.id,'import-chat',agent['id'])
        skill=self.import_skill(b'---\nname: Listing rules\n---\n\n# Rules\nCheck ingredients.','rules.md',agent['id'],'import-chat')
        self.assertEqual(skill['name'],'Listing rules');self.assertEqual(skill['config']['origin'],'user')
        self.assertIn(skill['id'],self.cap.agent(self.user.id,agent['id'])['config']['skill_ids'])
        self.assertIn(skill['id'],self.cap.list_available_skills(self.user.id,'import-chat')['skills'][0]['id'])
        self.assertEqual(self.cap.read_skill(self.user.id,skill['id'])['content'],skill['content'])
    def test_zip_preserves_companions_and_checks_ownership(self):
        body=self.archive({'package/SKILL.md':'# Listing rules\nRead references/rules.md','package/references/rules.md':'Check ingredients.'})
        skill=self.import_skill(body)
        self.assertIn('references/rules.md',self.cap.skill_files(self.user.id,skill['id']))
        self.assertEqual(self.cap.read_skill(self.user.id,skill['id'],'references/rules.md')['content'],'Check ingredients.')
        with self.assertRaises(ValueError):self.cap.read_skill(self.other.id,skill['id'],'references/rules.md')
        with self.assertRaises(ValueError):self.cap.read_skill(self.user.id,skill['id'],'../rules.md')
        self.cap.delete(self.user.id,skill['id']);self.assertEqual(self.cap.skill_imports.files(self.user.id,skill['id']),[])
    def test_rejects_unsafe_or_incomplete_packages_before_saving(self):
        for files in ({'../SKILL.md':'# bad'},{'readme.md':'No main'},{'a/SKILL.md':'# A','b/SKILL.md':'# B'},{'SKILL.md':'# Main','huge.txt':'x'*(6*1024*1024)}):
            with self.subTest(files=list(files)):
                with self.assertRaises(ValueError):self.import_skill(self.archive(files))
        self.assertEqual(self.cap.list(self.user.id,'skill'),[])
        with self.assertRaises(ValueError):parse_skill('empty.md',b'')
    def test_platform_import_is_local_to_the_selected_agent(self):
        skill=self.import_skill(b'# My listing rules\nUse verified sources.','listing.md','official-amazon')
        self.assertIn(skill['id'],self.cap.agent(self.user.id,'official-amazon')['config']['skill_ids'])
        self.assertNotIn(skill['id'],self.cap.agent(self.user.id,'official-tiktok')['config']['skill_ids'])
        self.store.ensure_session('main-chat',self.user.id);self.cap.set_chat_agent(self.user.id,'main-chat','main')
        self.assertNotIn(skill['id'],[item['id'] for item in self.cap.list_available_skills(self.user.id,'main-chat')['skills']])
    def test_shared_install_preserves_package_files(self):
        team=TeamAgents(self.cap);self.cap.team_agents=team;tid=team.create(self.user.id,'Import Team')['id'];team.add_member(self.user.id,tid,'skillreader','member')
        skill=self.import_skill(self.archive({'SKILL.md':'# Shared instructions','references/rules.md':'Use verified sources.'}))
        agent=self.cap.save(self.user.id,{'kind':'agent','name':'Shared agent','content':'Help with tasks','config':{'skill_ids':[skill['id']]}})
        request=team.submit(self.user.id,{'agent_id':agent['id'],'team_id':tid,'skill_ids':[skill['id']]});team.review(self.user.id,request['id'],'owner','approved')
        received=team.profiles(self.other.id)[0];imported_id=received['config']['skill_ids'][0]
        self.assertEqual(self.cap.read_skill(self.other.id,imported_id,'references/rules.md')['content'],'Use verified sources.')
if __name__=='__main__':unittest.main()
