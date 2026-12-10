import tempfile
import unittest
from pathlib import Path
from service.store import StudioStore
from service.capabilities import ConsoleCapabilities

class SessionSkillPinTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();root=Path(self.temp.name)
        self.store=StudioStore(root/'state.db',root);self.cap=ConsoleCapabilities(self.store)
        self.user,_=self.store.create_user('pinowner','testing123');self.other,_=self.store.create_user('pinreader','testing456')
        self.a=self.cap.save(self.user.id,{'kind':'skill','name':'Margin rule','content':'Keep at least 15% margin.','config':{}})
        self.b=self.cap.save(self.user.id,{'kind':'skill','name':'Tone rule','content':'Write short sentences.','config':{}})
    def tearDown(self):self.store._conn.close();self.temp.cleanup()
    def test_pin_persists_between_turns_and_isolated_to_a_session(self):
        self.cap.set_pinned_skill(self.user.id,'chat-a',self.a['id'],'main')
        self.cap.set_pinned_skill(self.user.id,'chat-b',self.b['id'],'main')
        self.cap.set_chat_resources(self.user.id,'chat-a',[],[])
        self.cap.set_chat_agent(self.user.id,'chat-a','main')
        self.assertEqual(self.cap.pinned_skill(self.user.id,'chat-a')['id'],self.a['id'])
        self.assertEqual(self.cap.pinned_skill(self.user.id,'chat-b')['id'],self.b['id'])
        prompt=self.cap.pinned_skill_context(self.user.id,'chat-a')
        self.assertIn('15% margin',prompt);self.assertIn('最高优先级业务规则',prompt)
        self.assertNotIn('short sentences',prompt)
    def test_replacing_and_unpinning_do_not_change_other_sessions_or_agent_bindings(self):
        self.cap.set_pinned_skill(self.user.id,'chat-a',self.a['id'],'main')
        self.cap.set_pinned_skill(self.user.id,'chat-b',self.a['id'],'main')
        self.cap.set_pinned_skill(self.user.id,'chat-a',self.b['id'],'main')
        self.assertEqual(self.cap.pinned_skill(self.user.id,'chat-a')['id'],self.b['id'])
        self.cap.set_pinned_skill(self.user.id,'chat-a',None,'main')
        self.assertIsNone(self.cap.pinned_skill(self.user.id,'chat-a'))
        self.assertEqual(self.cap.pinned_skill(self.user.id,'chat-b')['id'],self.a['id'])
    def test_pin_requires_owned_enabled_and_bound_skill(self):
        self.cap.set_pinned_skill(self.user.id,'owned',self.a['id'],'main')
        with self.assertRaises(ValueError):self.cap.set_pinned_skill(self.other.id,'owned',None,'main')
        with self.assertRaises(ValueError):self.cap.set_pinned_skill(self.other.id,'new',self.a['id'],'main')
        agent=self.cap.save(self.user.id,{'kind':'agent','name':'Bound agent','content':'Help users','config':{'skill_ids':[self.a['id']]}})
        with self.assertRaises(ValueError):self.cap.set_pinned_skill(self.user.id,'bound',self.b['id'],agent['id'])
        for prefix in ('run-','channel-'):
            with self.assertRaises(ValueError):self.cap.set_pinned_skill(self.user.id,prefix+'test',self.a['id'],'main')
    def test_new_agent_skill_can_be_pinned_without_replacing_the_session_persona(self):
        agent=self.cap.save(self.user.id,{'kind':'agent','name':'Agent','content':'Original persona','config':{'skill_ids':[self.a['id']]}})
        self.cap.set_pinned_skill(self.user.id,'older-chat',self.a['id'],agent['id'])
        self.cap.save(self.user.id,{'id':agent['id'],'kind':'agent','name':'Agent','content':'New persona','config':{'skill_ids':[self.a['id'],self.b['id']]}},agent['id'])
        self.cap.set_pinned_skill(self.user.id,'older-chat',self.b['id'],agent['id'])
        scope=self.cap.session_config(self.user.id,'older-chat')
        self.assertEqual(scope['agent_prompt'],'Original persona')
        self.assertEqual(self.cap.pinned_skill(self.user.id,'older-chat')['id'],self.b['id'])

    def test_deleted_skill_never_silently_remains_active(self):
        self.cap.set_pinned_skill(self.user.id,'owned',self.a['id'],'main')
        self.cap.delete(self.user.id,self.a['id'])
        self.assertTrue(self.cap.pinned_skill(self.user.id,'owned')['unavailable'])
        with self.assertRaises(ValueError):self.cap.pinned_skill_context(self.user.id,'owned')
        self.cap.set_pinned_skill(self.user.id,'owned',None,'main')
        self.assertEqual(self.cap.pinned_skill_context(self.user.id,'owned'),'')
    def test_switching_a_draft_agent_clears_its_pin(self):
        self.cap.set_pinned_skill(self.user.id,'draft',self.a['id'],'main')
        agent=self.cap.save(self.user.id,{'kind':'agent','name':'Other agent','content':'Help users','config':{'skill_ids':[]}})
        self.cap.set_chat_agent(self.user.id,'draft',agent['id'])
        self.assertIsNone(self.cap.pinned_skill(self.user.id,'draft'))
if __name__=='__main__':unittest.main()
