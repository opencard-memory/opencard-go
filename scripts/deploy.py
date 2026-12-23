#!/usr/bin/env python3
"""Deploy OpenCard Go Worker to Cloudflare (Workers + KV + DNS route + seed).

Required environment variables (kept in the vault, never in the repo):
  CLOUDFLARE_STATUS_TOKEN   Cloudflare API token (Workers Scripts/KV Edit + opencard.uk DNS/Workers Routes Edit)
  GO_ADMIN_TOKEN            Admin API token (issued by `vault`)
  UPSTASH_REDIS_REST_URL    Upstash Redis REST URL (opencard-edge, vault)
  UPSTASH_REDIS_REST_TOKEN  Upstash Redis REST token (opencard-edge, vault)

Usage:
  CLOUDFLARE_STATUS_TOKEN="$CLOUDFLARE_STATUS_TOKEN" GO_ADMIN_TOKEN="$GO_ADMIN_TOKEN" \
  UPSTASH_REDIS_REST_URL="$UPSTASH_REDIS_REST_URL" UPSTASH_REDIS_REST_TOKEN="$UPSTASH_REDIS_REST_TOKEN" \
  python3 scripts/deploy.py
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build  # noqa: E402

API = "https://api.cloudflare.com/client/v4"
ACCOUNT = os.environ.get("CF_ACCOUNT_ID", "c8d5330266914c4549b5ae3da3c9ecc0")
ZONE = os.environ.get("CF_ZONE_ID", "b58b38737d539b37cc30974e150d837d")
WORKER = "opencard-go"
KV_TITLE = "opencard-go"
HOSTNAME = "go.opencard.uk"
SUBDOMAIN = "go"
TOKEN = os.environ.get("CLOUDFLARE_STATUS_TOKEN", "")
ADMIN_TOKEN = os.environ.get("GO_ADMIN_TOKEN", "")
ONE_ISSUER = os.environ.get("ONE_ISSUER", "https://account.opencard.uk")
ONE_CLIENT_ID = os.environ.get("ONE_CLIENT_ID", "opencard-go")
SITE_URL = "https://" + HOSTNAME
UPSTASH_URL = os.environ.get("UPSTASH_REDIS_REST_URL", "")
UPSTASH_TOKEN = os.environ.get("UPSTASH_REDIS_REST_TOKEN", "")

OFFICIAL_SEED = [
    {"code": "cloud", "url": "https://cloud.opencard.uk", "title": "OpenCard Cloud", "titleEn": "OpenCard Cloud", "description": "무료 Alpine 컨테이너 클라우드 콘솔", "descriptionEn": "Free Alpine container cloud console"},
    {"code": "one", "url": "https://account.opencard.uk", "title": "OpenCard One", "titleEn": "OpenCard One", "description": "OpenCard 통합 계정·로그인", "descriptionEn": "OpenCard unified account and sign-in"},
    {"code": "ai", "url": "https://chat.opencard.uk", "title": "OpenCard AI", "titleEn": "OpenCard AI", "description": "AI와 바로 대화하는 채팅 서비스", "descriptionEn": "Chat with AI right away"},
    {"code": "studio", "url": "https://aiapihost.opencard.uk", "title": "OpenCard AI Studio", "titleEn": "OpenCard AI Studio", "description": "내 API로 연결하는 AI 스튜디오", "descriptionEn": "AI studio powered by your own API"},
    {"code": "status", "url": "https://status.opencard.uk", "title": "OpenCard Status", "titleEn": "OpenCard Status", "description": "전체 서비스 실시간 운영 상태", "descriptionEn": "Live operational status of every service"},
    {"code": "support", "url": "https://support.opencard.uk", "title": "OpenCard Support", "titleEn": "OpenCard Support", "description": "고객지원·FAQ·문의 접수", "descriptionEn": "Help center, FAQ and ticket support"},
    {"code": "docs", "url": "https://developers.opencard.uk", "title": "OpenCard Developers", "titleEn": "OpenCard Developers", "description": "API·OAuth 문서와 공식 SDK", "descriptionEn": "API & OAuth docs and official SDKs"},
    {"code": "developers", "url": "https://developers.opencard.uk", "title": "OpenCard Developers", "titleEn": "OpenCard Developers", "description": "개발자 포털·OAuth 앱 등록", "descriptionEn": "Developer portal and OAuth app registry"},
    {"code": "blog", "url": "https://blog.opencard.uk", "title": "OpenCard Blog", "titleEn": "OpenCard Blog", "description": "OpenCard 공식 기술 블로그", "descriptionEn": "The official OpenCard engineering blog"},
    {"code": "paste", "url": "https://paste.opencard.uk", "title": "OpenCard Paste", "titleEn": "OpenCard Paste", "description": "코드·텍스트 공유 서비스", "descriptionEn": "Share code and text instantly"},
    {"code": "voice", "url": "https://seoulmetrovoice.opencard.uk", "title": "OpenCard Voice", "titleEn": "OpenCard Voice", "description": "서울 지하철 안내 음성 생성", "descriptionEn": "Seoul Metro announcement voice synthesis"},
    {"code": "metro", "url": "https://seoulmetroscreen.opencard.uk", "title": "OpenCard Metro", "titleEn": "OpenCard Metro", "description": "서울 지하철 안내 화면", "descriptionEn": "Seoul Metro announcement screen"},
    {"code": "message", "url": "https://message.opencard.uk", "title": "OpenCard Message", "titleEn": "OpenCard Message", "description": "메시지를 주고받는 메신저", "descriptionEn": "Simple messenger for OpenCard"},
    {"code": "pdf", "url": "https://pdf.opencard.uk", "title": "OpenCard PDF", "titleEn": "OpenCard PDF", "description": "PDF 속 텍스트 편집 도구", "descriptionEn": "Edit text inside PDF files"},
    {"code": "code", "url": "https://codemaker.opencard.uk", "title": "OpenCard Code", "titleEn": "OpenCard Code", "description": "AI 코드 생성 서비스", "descriptionEn": "AI code generation service"},
    {"code": "news", "url": "https://www.joygonews.uk", "title": "조이고뉴스 2", "titleEn": "Joygo News 2", "description": "뉴스·제보·날씨·게시판", "descriptionEn": "News, reports, weather and community"},
    {"code": "tv", "url": "https://jegatv.joygonews.uk", "title": "JEGA TV", "titleEn": "JEGA TV", "description": "실시간 TV·뉴스 스트리밍", "descriptionEn": "Live TV and news streaming"},
    {"code": "maps", "url": "https://maps.opencard.uk", "title": "OpenCard Maps", "titleEn": "OpenCard Maps", "description": "지도 서비스", "descriptionEn": "OpenCard maps"},
    {"code": "keepfree", "url": "https://keepfree.opencard.uk", "title": "OPEN ANDROID", "titleEn": "OPEN ANDROID", "description": "안드로이드 개방성 캠페인", "descriptionEn": "Android openness campaign"},
    {"code": "home", "url": "https://www.opencard.uk", "title": "OpenCard", "titleEn": "OpenCard", "description": "OpenCard 홈페이지·서비스 목록", "descriptionEn": "OpenCard homepage and service directory"},
]


def multipart(fields):
    boundary = "----ocgo" + uuid.uuid4().hex
    out = []
    for name, value, filename, ctype in fields:
        out.append(f"--{boundary}\r\n".encode())
        if filename is not None:
            out.append(f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode())
            out.append(f"Content-Type: {ctype or 'application/octet-stream'}\r\n\r\n".encode())
            out.append(value if isinstance(value, bytes) else value.encode())
            out.append(b"\r\n")
        else:
            out.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
            out.append(value if isinstance(value, bytes) else str(value).encode())
            out.append(b"\r\n")
    out.append(f"--{boundary}--\r\n".encode())
    return b"".join(out), f"multipart/form-data; boundary={boundary}"


def api(method, path, data=None, body=None, content_type=None, raw=False):
    url = API + path
    headers = {"Authorization": f"Bearer {TOKEN}"}
    if content_type:
        headers["Content-Type"] = content_type
    if data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            content = r.read()
            if raw:
                return r.status, content
            return r.status, (json.loads(content) if content else {})
    except urllib.error.HTTPError as e:
        content = e.read()
        if raw:
            return e.code, content
        try:
            return e.code, json.loads(content)
        except Exception:
            return e.code, {"raw": content.decode(errors="replace")}


def ensure_kv():
    st, r = api("GET", f"/accounts/{ACCOUNT}/storage/kv/namespaces?per_page=100")
    if st != 200:
        raise SystemExit(f"KV list failed: {st} {r}")
    for ns in r.get("result", []):
        if ns.get("title") == KV_TITLE:
            return ns["id"]
    st, r = api("POST", f"/accounts/{ACCOUNT}/storage/kv/namespaces", {"title": KV_TITLE})
    if st != 200 or not r.get("success"):
        raise SystemExit(f"KV create failed: {st} {r}")
    print("kv namespace created:", r["result"]["id"])
    return r["result"]["id"]


def upload_worker(kv_id):
    dist = build.build()
    script = dist.read_bytes()
    metadata = {
        "main_module": "worker.js",
        "compatibility_date": "2026-12-01",
        "bindings": [
            {"type": "kv_namespace", "name": "GO_KV", "namespace_id": kv_id},
            {"type": "secret_text", "name": "GO_ADMIN_TOKEN", "text": ADMIN_TOKEN},
            {"type": "plain_text", "name": "SITE_URL", "text": SITE_URL},
            {"type": "plain_text", "name": "ONE_ISSUER", "text": ONE_ISSUER},
            {"type": "plain_text", "name": "ONE_CLIENT_ID", "text": ONE_CLIENT_ID},
            {"type": "secret_text", "name": "UPSTASH_REDIS_REST_URL", "text": UPSTASH_URL},
            {"type": "secret_text", "name": "UPSTASH_REDIS_REST_TOKEN", "text": UPSTASH_TOKEN},
        ],
    }
    body, ctype = multipart([
        ("metadata", json.dumps(metadata), None, "application/json"),
        ("worker.js", script, "worker.js", "application/javascript+module"),
    ])
    st, r = api("PUT", f"/accounts/{ACCOUNT}/workers/scripts/{WORKER}", body=body, content_type=ctype)
    if st != 200 or not r.get("success"):
        raise SystemExit(f"Worker upload failed: {st} {json.dumps(r)[:800]}")
    print("worker uploaded:", r.get("result", {}).get("modified_on") or "ok")


def ensure_dns_route():
    st, r = api("GET", f"/zones/{ZONE}/dns_records?type=AAAA&name={HOSTNAME}")
    recs = r.get("result", []) if st == 200 else []
    if recs:
        rec = recs[0]
        if rec.get("content") != "100::" or not rec.get("proxied"):
            st, r = api("PUT", f"/zones/{ZONE}/dns_records/{rec['id']}", {"type": "AAAA", "name": HOSTNAME, "content": "100::", "proxied": True, "ttl": 1})
            print("dns record updated:", st)
        else:
            print("dns record already present: AAAA", HOSTNAME, "-> 100:: (proxied)")
    else:
        st, r = api("POST", f"/zones/{ZONE}/dns_records", {"type": "AAAA", "name": HOSTNAME, "content": "100::", "proxied": True, "ttl": 1, "comment": "OpenCard Go Worker route"})
        print("dns record created:", st, json.dumps(r)[:160] if st != 200 else "ok")

    st, r = api("GET", f"/zones/{ZONE}/workers/routes")
    routes = r.get("result", []) if st == 200 else []
    pattern = HOSTNAME + "/*"
    existing = next((x for x in routes if x.get("pattern") == pattern), None)
    if existing and existing.get("script") == WORKER:
        print("worker route already set:", pattern, "->", WORKER)
    elif existing:
        st, r = api("PUT", f"/zones/{ZONE}/workers/routes/{existing['id']}", {"pattern": pattern, "script": WORKER})
        print("worker route updated:", st)
    else:
        st, r = api("POST", f"/zones/{ZONE}/workers/routes", {"pattern": pattern, "script": WORKER})
        print("worker route created:", st, json.dumps(r)[:160] if st != 200 else "ok")


def link_metadata(link):
    host = ""
    try:
        host = urllib.parse.urlparse(link["target"]).hostname or ""
    except Exception:
        pass
    return {
        "clicks": int(link.get("clicks") or 0),
        "createdAt": int(link.get("createdAt") or 0),
        "expiresAt": int(link.get("expiresAt") or 0),
        "official": 1 if link.get("official") else 0,
        "ownerEmail": link.get("ownerEmail") or "",
        "targetHost": host[:120],
        "title": (link.get("title") or "")[:80],
        "titleEn": (link.get("titleEn") or "")[:80],
        "seedOrder": int(link.get("seedOrder") if isinstance(link.get("seedOrder"), (int, float)) else 999),
    }


def seed_official(kv_id):
    now_ms = int(time.time() * 1000)
    bulk = []
    for i, s in enumerate(OFFICIAL_SEED):
        st, raw = api("GET", f"/accounts/{ACCOUNT}/storage/kv/namespaces/{kv_id}/values/link:{s['code']}", raw=True)
        existing = None
        if st == 200:
            try:
                existing = json.loads(raw)
            except Exception:
                existing = None
        link = dict(existing) if existing else {
            "code": s["code"],
            "target": s["url"],
            "createdAt": now_ms,
            "expiresAt": None,
            "clicks": 0,
            "lastClickAt": None,
            "redirectType": 302,
            "owner": None,
            "ownerEmail": None,
            "ownerName": None,
            "manageHash": None,
            "official": True,
            "title": s["title"],
            "titleEn": s["titleEn"],
            "description": s.get("description") or None,
            "descriptionEn": s.get("descriptionEn") or None,
            "seedOrder": i,
        }
        link.update({
            "target": s["url"],
            "title": s["title"],
            "titleEn": s["titleEn"],
            "description": s.get("description") or None,
            "descriptionEn": s.get("descriptionEn") or None,
            "official": True,
            "expiresAt": None,
            "redirectType": 302,
            "seedOrder": i,
        })
        bulk.append({"key": "link:" + s["code"], "value": json.dumps(link, ensure_ascii=False), "metadata": link_metadata(link)})
    bulk.append({"key": "official:index", "value": json.dumps([s["code"] for s in OFFICIAL_SEED])})
    st, r = api("PUT", f"/accounts/{ACCOUNT}/storage/kv/namespaces/{kv_id}/bulk", bulk)
    if st != 200 or not r.get("success"):
        print("seed bulk failed:", st, json.dumps(r)[:400])
        return False
    print(f"official shortcuts seeded: {len(bulk)}")
    return True


def main():
    if not TOKEN or not ADMIN_TOKEN or not UPSTASH_URL or not UPSTASH_TOKEN:
        raise SystemExit("missing env: CLOUDFLARE_STATUS_TOKEN / GO_ADMIN_TOKEN / UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN")
    kv_id = ensure_kv()
    print("kv namespace:", kv_id)
    upload_worker(kv_id)
    seed_official(kv_id)
    ensure_dns_route()
    print("done.")


if __name__ == "__main__":
    main()
