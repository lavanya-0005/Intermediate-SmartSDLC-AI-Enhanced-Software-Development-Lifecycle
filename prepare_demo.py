"""Restore the browser runtime from the version used by the hosted demo."""
from pathlib import Path
import hashlib
import io
import tarfile
import urllib.request

DIST = Path(__file__).resolve().parent / "docs" / "demo" / "static"
URL = "https://registry.npmjs.org/@huggingface/transformers/-/transformers-3.8.1.tgz"
HASHES = {'ort-wasm-simd-threaded.jsep.mjs': '08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9',
 'ort-wasm-simd-threaded.jsep.wasm': 'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39',
 'transformers.min.js': 'aa5002b70e789798da263f5f99c62bd3e8fcd0c119258a493c40c180648365fa'}


def prepare():
    missing = []
    for name, digest in HASHES.items():
        target = DIST / name
        if not target.exists():
            missing.append(name)
        elif hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Unexpected local file: {target}. Review it before replacing.")
    if missing:
        with urllib.request.urlopen(URL, timeout=120) as response:
            package = io.BytesIO(response.read())
        with tarfile.open(fileobj=package, mode="r:gz") as archive:
            for name in missing:
                content = archive.extractfile("package/dist/" + name).read()
                if hashlib.sha256(content).hexdigest() != HASHES[name]:
                    raise ValueError(f"Unexpected runtime content: {name}")
                (DIST / name).write_bytes(content)
    print("Browser runtime verified. Serve docs/demo on localhost or HTTPS.")


if __name__ == "__main__":
    prepare()
