import tempfile
import unittest
from pathlib import Path
from service.capabilities import ConsoleCapabilities
from service.store import StudioStore

class AgentAvatarPresetTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        self.store = StudioStore(root / 'state.db', root)
        self.cap = ConsoleCapabilities(self.store)
        self.user, _ = self.store.create_user('avataruser', 'testing123')
    def tearDown(self):
        self.store._conn.close()
        self.temp.cleanup()
    def test_creation_preserves_new_preset_avatars_and_agent_names(self):
        for style in ('line', 'pixel', '3d'):
            for index in range(6):
                avatar = f'expert-avatar:{style}:{index}'
                agent = self.cap.save(self.user.id, {'kind':'agent','name':'电商专家','content':'整理经营日报','config':{'avatar':avatar}})
                self.assertEqual(agent['name'], '电商专家')
                self.assertEqual(agent['config']['avatar'], avatar)
    def test_invalid_presets_and_external_avatar_addresses_are_rejected(self):
        for avatar in ('expert-avatar:line:6','expert-avatar:line:-1','expert-avatar:unknown:0','https://example.com/avatar.svg','expert-avatar:line:2x'):
            with self.subTest(avatar=avatar), self.assertRaises(ValueError):
                self.cap.save(self.user.id, {'kind':'agent','name':'电商专家','content':'整理经营日报','config':{'avatar':avatar}})
