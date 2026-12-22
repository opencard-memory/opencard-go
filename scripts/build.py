#!/usr/bin/env python3
"""Bundle src/worker.js + src/qr.js + public/* static assets into dist/worker.js (single ES module)."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SRC = ROOT / "src" / "worker.js"
QR = ROOT / "src" / "qr.js"
DIST = ROOT / "dist"


def build():
    assets = {}
    for p in sorted(PUBLIC.rglob("*")):
        if p.is_file():
            key = "/" + p.relative_to(PUBLIC).as_posix()
            assets[key] = p.read_text(encoding="utf-8")
    code = SRC.read_text(encoding="utf-8")
    if "/*__ASSETS__*/" not in code:
        raise SystemExit("src/worker.js is missing the /*__ASSETS__*/ placeholder")
    if "/*__QR__*/" not in code:
        raise SystemExit("src/worker.js is missing the /*__QR__*/ placeholder")
    qr_code = QR.read_text(encoding="utf-8")
    code = code.replace("/*__ASSETS__*/", "const ASSETS = " + json.dumps(assets, ensure_ascii=False) + ";", 1)
    code = code.replace("/*__QR__*/", qr_code, 1)
    DIST.mkdir(exist_ok=True)
    out = DIST / "worker.js"
    out.write_text(code, encoding="utf-8")
    print(f"built {out.relative_to(ROOT)}: {out.stat().st_size} bytes, {len(assets)} assets")
    return out


if __name__ == "__main__":
    build()
