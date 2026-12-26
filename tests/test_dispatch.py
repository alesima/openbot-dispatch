import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "openbot-dispatch"


class DispatchTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "Shared"
        self.task = Path(self.tmp.name) / "article.md"
        self.task.write_text("# Hello\n\nbody text\n", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def dispatch(self, *extra):
        return subprocess.run(
            [sys.executable, str(SCRIPT), str(self.task), "--root", str(self.root), *extra],
            capture_output=True,
            text=True,
        )

    def test_dry_run_prints_payload_and_writes_nothing(self):
        result = self.dispatch("--dry-run", "--target", "publish", "--title", "My Post")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("# conteudo — pending dispatch", result.stdout)
        self.assertIn("- target: publish", result.stdout)
        self.assertIn("Execute the task described in the content below", result.stdout)
        self.assertIn("body text", result.stdout)
        self.assertFalse(self.root.exists())

    def test_custom_instructions_preserved_verbatim(self):
        result = self.dispatch("--dry-run", "--instructions", "Do exactly X, then report Y.")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("- task: Do exactly X, then report Y.", result.stdout)

    def test_send_writes_pending_drop_in_default_bucket(self):
        result = self.dispatch("--target", "publish", "--title", "My Post")
        self.assertEqual(result.returncode, 0, result.stderr)
        path = Path(result.stdout.strip())
        self.assertTrue(path.is_file())
        self.assertEqual(path.parent.name, "conteudo")
        self.assertTrue(path.name.startswith("pending-"), path.name)
        self.assertTrue(path.name.endswith("-my-post.md"), path.name)
        text = path.read_text(encoding="utf-8")
        self.assertIn("- title: My Post", text)
        self.assertIn("## Content", text)
        self.assertIn("body text", text)

    def test_custom_bucket_and_generic_instructions(self):
        result = self.dispatch("--bucket", "outreach")
        self.assertEqual(result.returncode, 0, result.stderr)
        path = Path(result.stdout.strip())
        self.assertEqual(path.parent.name, "outreach")
        text = path.read_text(encoding="utf-8")
        self.assertIn("Execute the task described in the content below", text)

    def test_title_defaults_to_file_stem(self):
        result = self.dispatch("--dry-run")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("- title: article", result.stdout)

    def test_invalid_bucket_rejected(self):
        result = self.dispatch("--bucket", "../evil")
        self.assertNotEqual(result.returncode, 0)

    def test_missing_file_rejected(self):
        result = subprocess.run(
            [sys.executable, str(SCRIPT), str(self.root / "nope.md"), "--root", str(self.root)],
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("error", result.stderr)


if __name__ == "__main__":
    unittest.main()
