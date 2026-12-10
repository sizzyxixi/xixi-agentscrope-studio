import importlib.util
from pathlib import Path
import tempfile
import unittest
spec=importlib.util.spec_from_file_location('release_agents',Path(__file__).resolve().parents[1]/'deploy/ecs/release-agent-experience.py')
release=importlib.util.module_from_spec(spec);spec.loader.exec_module(release)
class ReleaseCandidateTests(unittest.TestCase):
    def test_frontend_reuse_requires_identical_source_inputs(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for name in ('package.json','package-lock.json','next.config.ts','tsconfig.json','postcss.config.mjs','vite.config.ts'):(root/name).write_text(name)
            (root/'app').mkdir();(root/'app/page.tsx').write_text('initial')
            original=release.web_fingerprint(root)
            (root/'public').mkdir();(root/'public/release.json').write_text('new release metadata')
            self.assertEqual(release.web_fingerprint(root),original)
            (root/'app/page.tsx').write_text('changed')
            self.assertNotEqual(release.web_fingerprint(root),original)
    def test_candidate_initializes_catalog_without_starting_business_workers(self):
        self.assertIn('await platform_catalog.prepare_schema()',release.PREVIEW_APP)
        self.assertIn('await platform_catalog.seed()',release.PREVIEW_APP)
        self.assertNotIn('legacy_lifespan',release.PREVIEW_APP)
if __name__=='__main__':unittest.main()
