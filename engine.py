"""Offline tools never import, evaluate or run a user's program."""

import json
import ast, re, io, tokenize
from pypdf import PdfReader


def require(ok, message):
    if not ok:
        raise ValueError(message)


def extract(stream):
    require(stream.read(5) == b"%PDF-", "Choose a valid PDF.")
    stream.seek(0)
    try:
        reader = PdfReader(stream)
        if reader.is_encrypted or not 1 <= len(reader.pages) <= 15:
            raise RuntimeError()
        text = "\n".join(p.extract_text() or "" for p in reader.pages)
    except Exception:
        raise ValueError("Use a readable, unencrypted PDF of 1–15 pages.")
    require(text.strip(), "No text found. Use a text PDF or paste the requirements.")
    return text


def classify(text):
    rows = []
    for line in re.split(r"\n+|(?<=[.!?])\s+", text):
        line = line.strip(" •-\t")
        if len(line) < 4:
            continue
        category = "Functional"
        for name, pattern in [
            ("Security", "encrypt|password|authenticat|permission|privacy"),
            (
                "Quality",
                "latency|second|speed|uptime|availability|accessible|performance|concurrent",
            ),
            ("Interface", "theme|layout|dark mode|screen"),
        ]:
            if re.search(pattern, line, re.I):
                category = name
                break
        rows.append(
            dict(
                text=line,
                category=category,
                priority=(
                    "High"
                    if re.search(r"\b(must|shall|critical|required)\b", line, re.I)
                    else "Review"
                ),
            )
        )
    require(0 < len(rows) <= 150, "Enter 1–150 requirements, one per line.")
    return rows


# Small, reviewed Python examples with expected values for offline tests.
RECIPES = [
    (
        r"prime",
        """def is_prime(n):
    if n < 2:
        return False
    return all(n % i for i in range(2, int(n ** 0.5) + 1))""",
        [(1, False), (2, True), (9, False), (17, True)],
    ),
    (
        r"palindrome",
        """def is_palindrome(text):
    clean = "".join(c for c in text.casefold() if c.isalnum())
    return clean == clean[::-1]""",
        [("Radar", True), ("apple", False), ("", True)],
    ),
    (
        r"factorial",
        """def factorial(n):
    if n < 0:
        raise ValueError("Expected a nonnegative integer")
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result""",
        [(0, 1), (1, 1), (5, 120)],
    ),
    (
        r"reverse",
        """def reverse(text):
    return text[::-1]""",
        [("abc", "cba"), ("", ""), ("a", "a")],
    ),
    (
        r"\b(add|sum|addition)\b",
        """def add(a, b):
    return a + b""",
        [((2, 3), 5), ((-3, 1), -2), ((0, 0), 0)],
    ),
    (
        r"even",
        """def is_even(n):
    return n % 2 == 0""",
        [(0, True), (-1, False), (4, True)],
    ),
]


def parse(code):
    try:
        return ast.parse(code)
    except (SyntaxError, RecursionError, ValueError) as e:
        raise ValueError(
            f"Line {getattr(e,'lineno','?')} • {getattr(e,'msg','Check syntax or nesting')}"
        )


def repair(code):
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(code).readline))
        fixed = tokenize.untokenize(
            [
                (
                    t._replace(string="print")
                    if t.type == tokenize.NAME and t.string == "pritn"
                    else t
                )
                for t in tokens
            ]
        )
    except (tokenize.TokenError, IndentationError):
        fixed = code
    try:
        ast.parse(fixed)
    except SyntaxError as e:
        if e.msg == "expected ':'":
            lines = fixed.splitlines()
            head, sep, comment = lines[e.lineno - 1].partition("#")
            lines[e.lineno - 1] = head.rstrip() + ":" + sep + comment
            fixed = "\n".join(lines)
    parse(fixed)
    return fixed, (
        "Corrected a typo or missing colon. Review the change."
        if fixed != code
        else "No automatic change. Parsing cannot verify logic."
    )


def offline(tool, text):
    if tool == "generate-code":
        match = re.search(r"\b(?:prints?|displays?|repeats?|shows?)\s+(.+?)\s+(?:(?:into|for|exactly)\s+)?(\d{1,6}|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:times?|x)(?:\s+in python)?[.!?]*$", text.strip(), re.I)
        if match:
            name, count = match.groups()
            words = "zero one two three four five six seven eight nine ten".split()
            n = int(count) if count.isdecimal() else words.index(count.lower())
            name = re.sub(r"^(?:the |my )?name\s+| +name$", "", name.strip(), flags=re.I)
            if len(name) >= 2 and name[0] in "\"'" and name[-1] == name[0]:
                name = name[1:-1]
            require(name and 1 <= n <= 10000, "Enter text and a count from 1 to 10,000.")
            return (f"for _ in range({n}):\n    print({json.dumps(name, ensure_ascii=False)})",
                    f"Prints the supplied text on {n} separate lines. Offline Python rule.")
        for pattern, code, _ in RECIPES:
            if re.search(pattern, text, re.I):
                return (
                    code,
                    "Matched a Python example. Review it against your requirements.",
                )
        raise ValueError(
            "Start Ollama for custom prompts. Offline examples support prime, palindrome, factorial, reverse, add and even."
        )
    if tool == "fix-bug":
        return repair(text)
    if tool == "chatbot":
        for pattern, answer in [
            (
                "flask",
                "Flask maps HTTP requests to Python functions. In SmartSDLC the upload route reads PDF text and returns JSON.",
            ),
            (
                "test",
                "Paste a Python function in Test builder. Check normal inputs, boundaries and invalid inputs. Save the source as solution.py.",
            ),
            (
                "sdlc|requirement",
                "SDLC covers requirements, design, implementation, testing, deployment and maintenance. Start by listing one requirement per line.",
            ),
            (
                "ollama",
                "Run ollama pull qwen2.5-coder:1.5b and start Ollama. Refresh the connection in the sidebar.",
            ),
        ]:
            if re.search(pattern, text, re.I):
                return answer, "Offline guide"
        raise ValueError(
            "Offline guide covers Flask, SDLC, tests and Ollama. Start Ollama for open questions."
        )
    if tool == "generate-tests" and text.isidentifier():
        text = next(
            (c for _, c, _ in RECIPES if c.startswith("def " + text + "(")), text
        )
    tree = parse(text)
    funcs = [
        f for f in tree.body if isinstance(f, (ast.FunctionDef, ast.AsyncFunctionDef))
    ]
    if tool == "generate-tests":
        require(funcs, "Paste a Python function with its expected behavior.")
        f = funcs[0]
        for _, code, cases in RECIPES:
            if f.name == ast.parse(code).body[0].name:
                out = [
                    "from solution import " + f.name,
                    "",
                    "def test_" + f.name + "():",
                ]
                for args, result in cases:
                    params = ", ".join(
                        map(repr, args if isinstance(args, tuple) else (args,))
                    )
                    out.append(f"    assert {f.name}({params}) == {result!r}")
                return (
                    "\n".join(out),
                    "Assumes the standard example contract. Save the function as solution.py and tests as test_solution.py.",
                )
        raise ValueError(
            "Custom test design needs Ollama. Offline functions include add, reverse, is_prime, factorial, is_even and is_palindrome."
        )
    lines = [f"{len(text.splitlines())} lines • {len(funcs)} top-level functions"]
    for f in funcs:
        lines.append(f"\n{f.name}({ast.unparse(f.args)})")
        if ast.get_docstring(f):
            lines.append(ast.get_docstring(f))
        for node in ast.walk(f):
            if isinstance(node, ast.Return):
                lines.append(
                    "Returns " + (ast.unparse(node.value) if node.value else "None")
                )
    lines.extend(
        [
            "Branches: " + str(sum(isinstance(n, ast.If) for n in ast.walk(tree))),
            "Loops: "
            + str(sum(isinstance(n, (ast.For, ast.While)) for n in ast.walk(tree))),
            "Calls: "
            + (
                ", ".join(
                    dict.fromkeys(
                        ast.unparse(n.func)
                        for n in ast.walk(tree)
                        if isinstance(n, ast.Call)
                    )
                )
                or "none"
            ),
        ]
    )
    return "\n".join(lines), "Python structure from the abstract syntax tree."


def table_program(prompt):
    """Handle direct multiplication requests without guessing about data tables."""
    text = prompt.lower().strip()
    if re.search(r'\b(?:data|sql|html|database|pandas|periodic|excel|columns?|records?|csv|rows?|truth|hash|pivot|frequency|points?|sorting|nested|recursive|recursion|while|function|input|class|array|list|reverse|descending)\b', text):
        return None
    match = re.search(r'(?<![\w.-])([0-9]{1,6})(?:st|nd|rd|th)?\s*(?:times?\s+|multiplication\s+)?table\b', text) or re.search(r'\b(?:multiplication\s+|times?\s+)?table\s+(?:of|for)\s+([0-9]{1,6})\b', text)
    if not match:
        return None
    tail = text[match.end():]
    span = re.search(r'\b(?:from\s+)?([0-9]{1,5})\s*(?:to|through|-)\s*([0-9]{1,5})\b', tail)
    limit = re.search(r'\b(?:up\s*to|till|until|through)\s+([0-9]{1,5})\b', tail)
    start = int(span[1]) if span else 1
    end = int(span[2]) if span else int(limit[1]) if limit else 10
    bounds = span or limit
    if re.search(r'\d', tail.replace(bounds[0], '', 1) if bounds else tail):
        return None
    require(0 <= end - start < 10000, "Choose an increasing range of at most 10,000 lines.")
    n = int(match[1])
    code = (f'num = {n}\n\nfor i in range({start}, {end+1}):\n'
            '    print(f"{num} x {i} = {num * i}")')
    return code, f"Multiplication table • {start} to {end} inclusive. Last product: {n * end}."
