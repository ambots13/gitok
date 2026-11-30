import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from urllib.parse import urlencode
from urllib.request import urlopen


CLI = Path(__file__).resolve().with_name("gitok")


class ViewerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name)
        self.git("init", "-q", "-b", "main")
        sub = self.repo / "nested"
        sub.mkdir()
        self.viewer = subprocess.Popen([CLI, "--no-browser"], cwd=sub,
                                       stdout=subprocess.PIPE, text=True)
        self.addCleanup(self.stop)
        self.url = self.viewer.stdout.readline().removeprefix("Gitok: ").strip()
        self.assertTrue(self.url.startswith("http://127.0.0.1:"))

    def git(self, *args):
        return subprocess.check_output(["git", "-c", "user.name=Tester", "-c",
                                       "user.email=test@example.invalid", "-c",
                                       "commit.gpgSign=false", *args], cwd=self.repo, text=True)

    def stop(self):
        self.viewer.terminate()
        self.viewer.wait(timeout=5)
        self.viewer.stdout.close()

    def api(self, route, **params):
        with urlopen(self.url + route + "?" + urlencode(params), timeout=5) as response:
            return json.load(response)

    def commit(self, file, text):
        (self.repo / file).write_text(text)
        self.git("add", file)
        self.git("commit", "-qm", "Add " + file)

    def test_subdirectory_and_empty_history(self):
        self.assertEqual(self.api("info")["repo"], str(self.repo))
        self.assertEqual(self.api("history"), {"rows": [], "more": False})

    def test_diverged_branch_and_search(self):
        self.commit("common", "base\n")
        self.git("branch", "topic")
        self.commit("main-only", "not part of topic\n")
        self.git("switch", "-q", "topic")
        self.commit("feature", "feature content\n")
        self.git("switch", "-q", "main")
        pair = {"base": "refs/heads/main", "tip": "refs/heads/topic"}
        commits = [r for r in self.api("history", **pair)["rows"] if len(r) == 6]
        self.assertEqual([r[2] for r in commits], ["Add feature"])
        patch = self.api("patch", **pair)["text"]
        self.assertIn("+feature content", patch)
        self.assertNotIn("main-only", patch)
        self.assertIn("Add feature", self.api("patch", oid=commits[0][1])["text"])
        found = [r[2] for r in self.api("history", q="FEATURE", **pair)["rows"] if len(r) == 6]
        self.assertEqual(found, ["Add feature"])
        self.assertEqual(self.git("branch", "--show-current").strip(), "main")

    def test_checkpoint_ref_is_opt_in(self):
        self.commit("common", "base\n")
        self.git("switch", "--detach", "-q")
        self.git("commit", "--allow-empty", "-qm", "Agent host session example - turn 15")
        self.git("update-ref", "refs/checkpoints/example", "HEAD")
        self.git("switch", "-q", "main")
        for scope, revision in [({}, "HEAD"), ({"scope": "all"}, "--all")]:
            expected = self.git("log", "--format=%H", revision).splitlines()
            actual = [r[1] for r in self.api("history", **scope)["rows"] if len(r) == 6]
            self.assertEqual(actual, expected)


if __name__ == "__main__":
    unittest.main()
