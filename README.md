# SmartSDLC

[![Open live demo](https://img.shields.io/badge/Live_Demo-Open_SmartSDLC-5746DB?style=for-the-badge)](https://smart-sdlc-lavanya-0005.stormytitan16384.chatgpt.site) · [Project report](docs/SmartSDLC_Report.pdf) · [Mobile view](docs/390.png)

SmartSDLC connects requirements, code review and test design in a six-tool workspace. Select a requirement, generate a function and pass it directly to the test builder. The interface identifies whether a rule or a language model produced the result.

**Try it without a model download** — Open [Code generator](https://smart-sdlc-lavanya-0005.stormytitan16384.chatgpt.site/#generate-code), select Python and enter `Write a 12th table program`. The result should use `range(1, 11)` and end at 120 when run. For a second example, uncheck **On-device AI**, select **Try example**, generate a prime checker and send it to **Test builder**. Uncheck AI in the new tool to see its sample assertions.

![Local workspace with six tools](docs/workspace.png)

| Capability | Public website | Local application |
| --- | --- | --- |
| Inference | Qwen2.5 Coder 0.5B via Transformers.js and ONNX Runtime Web | Optional Ollama via Flask |
| Requirements | Pasted text | Text or a text-based PDF |
| Python analysis | Pattern matching or AI | AST, tokenizer or AI |
| Saved results | Current browser tab | Session-scoped SQLite |
| Runtime | Browser worker | Python and Waitress on localhost |

## Public edition

Open Code generator, choose a language, type a custom requirement and select Generate code. The first AI run asks before downloading about 675 MB including [Qwen2.5-Coder 0.5B Instruct](https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct) from Hugging Face. Use a modern desktop browser with WebAssembly SIMD, enough memory and a stable connection. The browser may cache the files. A fresh profile may need to download them again.

Transformers.js 3.8.1 and ONNX Runtime Web run generation in a worker. No inference key is required. Prompts stay in the browser. Results can be wrong or cut short, so inspect them before use. Direct Python multiplication tables and print repetitions use deterministic rules. Try "write a 12th table program" or "7 times table from 3 to 15". Custom algorithms still use the model. Uncheck On-device AI for the other built-in Python examples. Requirements use text and keyword grouping. The browser edition has no PDF parser or Python execution.

## Try the separate Flask edition on Windows

1. Extract the ZIP. Open the SmartSDLC folder containing main.py in VS Code. Install Python 3.11 with the Windows launcher.
2. Double-click Start.bat. The first launch needs internet for dependencies. A browser opens at http://127.0.0.1:5000. Keep the terminal open. Stop with Ctrl+C. No Live Server, database service or API token is needed.
3. Choose Requirements and upload [sample.pdf](static/sample.pdf). Analyze, select Code #1, turn off AI to test the example, and generate a prime checker. Choose Test builder, build tests and download both results. Select Save result before running a tool to keep its output in History.
4. Try Bug fixer → Try example → Review code. Inspect the inserted colon and corrected print call. Try Code summary with the same corrected function. Open the assistant and ask “What is Flask?”

Manual setup in the VS Code PowerShell terminal if the launcher fails

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```

## Optional local AI

Install [Ollama for Windows](https://ollama.com/download/windows), start the desktop app, then run the following in a second terminal.

```powershell
ollama pull qwen2.5-coder:1.5b
ollama list
```

Click Offline tools in the sidebar to refresh. The exact model tag must match. For another installed model set `$env:SMART_MODEL="your-model:tag"` before starting main.py. The Flask process calls the local Ollama /api/tags and /api/chat endpoints on port 11434. Use a locally installed model. No external AI provider or paid key is configured. Hardware and prompt length affect latency. On an incomplete response shorten the prompt or switch off AI.

Verify a real connection by asking for a function outside the presets, such as a Python function that counts vowels. The result badge must show the configured model. Review correctness manually. The automated Flask tests mock Ollama success and timeout responses.

## Features and boundaries

| Tool | Local rules | With Ollama |
|---|---|---|
| Requirements | PDF or text, one item per line, suggested category and priority | Same deterministic classification |
| Generator | Multiplication tables, repeated printing with variable text and count plus six Python recipes matched by keyword | Custom prompts in Python, JS, Java, C and SQL |
| Fixer | Python print typo and a missing colon in simple cases | Suggested corrections and comments |
| Test builder | pytest examples for add, is_even, is_prime, factorial, is_palindrome and reverse | Draft tests based on source |
| Summary | Python AST signatures, returns, calls, loops and branches | Natural language explanation |
| Assistant | Short FAQ about development | Chat using up to four earlier messages |

The offline examples assume the conventional signatures shown by the generator. Check the contract, expected values and imports. No submitted or generated source runs on the server. Downloaded Python files use solution.py and test_solution.py. Review them in a disposable workspace before choosing to run pytest. Only run trusted files.

![Generator](docs/1440.png)

[Mobile screenshot](docs/390.png)

## Architecture

- static/index.html, style.css, app.js and icons.js provide the responsive dashboard, theme, tool handoff, downloads and chat. Icon attribution is in static/Lucide-LICENSE.txt.
- main.py provides Flask routes, a loopback Waitress server, Ollama integration and session-scoped SQLite history. The six POST routes are /upload, /generate-code, /fix-bug, /generate-tests, /summarize-code and /chatbot.
- engine.py extracts PDF text via pypdf, groups requirement lines with regular expressions and uses Python ast and tokenize for static inspection.
- tests/test_app.py exercises the HTTP API, parsing, session isolation and mocked model responses. Run from the project root with the command below.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Privacy and deployment

Use the Flask edition on your own machine with trusted small PDFs. The UI accepts text PDFs up to 2 MB, 15 pages and 12,000 extracted characters. Scans require OCR elsewhere. Uploads are processed in memory. Saved results may contain source text. SQLite stores up to 40 outputs per session, with cleanup after seven days on history access. The signing key changes after restart. Clear history before stopping to delete your entries. Chat is in page memory. Keep secrets and confidential documents out of prompts.

## Reproduce the public edition

The hosted app already includes the browser runtime. A source checkout keeps three generated runtime assets out of Git. Run the following commands in the project root to download Transformers.js 3.8.1 from npm, check the three file hashes and serve the same static files locally.

```powershell
py prepare_demo.py
py -m http.server 8080 --bind 127.0.0.1 --directory docs/demo
```

Open http://127.0.0.1:8080. For HTTPS hosting, publish only the prepared contents of `docs/demo`. The model weights download separately when the visitor approves AI use.

Run `node tests/browser.cjs` for an optional browser logic check. It exercises all six quick tools, history and routing with a stub for model calls. This check does not measure AI accuracy. Review generated code before running it.

## Author

[Lavanya Balaga on GitHub](https://github.com/lavanya-0005) · [![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/lavanya-balaga-64b033319/)
