import io, unittest, tempfile
from pathlib import Path
from unittest.mock import patch
from main import app
from engine import RECIPES, offline


class TestWorkspace(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        app.config.update(TESTING=True, DB=Path(tmp.name) / "db")
        self.c = app.test_client()

    def test_flow(self):
        with self.c.get("/") as response:
            self.assertEqual(response.status_code, 200)
        for _, code, cases in RECIPES:
            test = offline("generate-tests", code)[0]
            self.assertIn("assert ", test)
            compile(test, "test_solution.py", "exec")
            self.assertIn("Returns", offline("summarize-code", code)[0])

    def test_upload(self):
        data = Path("static/sample.pdf").read_bytes()
        r = self.c.post("/upload", data={"file": (io.BytesIO(data), "sample.pdf")})
        self.assertEqual(r.status_code, 200)
        self.assertIn("Security", r.json["output"])

    def test_bad_files(self):
        for name in ["bad.pdf", "bad.txt"]:
            self.assertEqual(
                self.c.post(
                    "/upload", data={"file": (io.BytesIO(b"bad"), name)}
                ).status_code,
                400,
            )

    def test_blank(self):
        self.assertEqual(self.c.post("/fix-bug", json={"code": "  "}).status_code, 400)

    def test_history(self):
        self.c.post("/generate-code", json=dict(prompt="prime", save=True, ai=False))
        self.assertEqual(app.test_client().get("/history").json, [])
        self.assertEqual(len(self.c.get("/history").json), 1)
        self.c.delete("/history")
        self.assertEqual(self.c.get("/history").json, [])

    def test_repair(self):
        self.assertEqual(
            offline("fix-bug", 'if True\n    pritn("pritn")')[0],
            'if True:\n    print("pritn")',
        )

    def test_origin(self):
        self.assertEqual(
            self.c.get(
                "/history", headers={"Origin": "https://example.org"}
            ).status_code,
            403,
        )

    @patch("main.ready", return_value=True)
    @patch("main.ollama", return_value={"message": {"content": "Example answer"}})
    def test_ai_contract(self, client, status):
        r = self.c.post("/chatbot", json={"question": "What is Python?"})
        self.assertEqual(r.json["response"], "Example answer")
        self.assertEqual(client.call_args.args[0], "chat")

    @patch("main.ready", return_value=True)
    @patch("main.ollama", side_effect=TimeoutError)
    def test_unavailable(self, client, status):
        self.assertEqual(
            self.c.post("/generate-code", json={"prompt": "abc"}).status_code, 400
        )

    def test_print_loop(self):
        for prompt, expected in [
            ("write a program that prints lavanya name into 5 times", 'for _ in range(5):\n    print("lavanya")'),
            ('print "Hello world" three times', 'for _ in range(3):\n    print("Hello world")'),
        ]:
            response = self.c.post("/generate-code", json={"prompt":prompt,"ai":False})
            self.assertEqual(response.json["generated_code"],expected)

    @patch("main.ready", side_effect=AssertionError("Should not contact model"))
    def test_multiplication(self, ready):
        for prompt, n, first, last in [
            ("write a 12th table program", 12, 1, 10),
            ("7 times table from 3 to 15", 7, 3, 15),
            ("multiplication table of 17 up to 20", 17, 1, 20),
        ]:
            result = self.c.post("/generate-code", json={"prompt":prompt, "ai":True})
            self.assertEqual(result.json["output"],
                f'num = {n}\n\nfor i in range({first}, {last+1}):\n'
                '    print(f"{num} x {i} = {num * i}")')

    def test_table_context(self):
        from engine import table_program
        for text in ["data table of 12 rows", "SQL table of 5 columns",
                     "12th table using a while loop", "table of 12 data points"]:
            self.assertIsNone(table_program(text))
