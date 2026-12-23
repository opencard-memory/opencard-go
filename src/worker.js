/*
 * OpenCard Go — go.opencard.uk
 * Cloudflare Workers + Workers KV URL shortener.
 *
 * Runs completely outside the opencard home server. Short links keep working
 * even when the home server is offline.
 *
 * Features:
 *  - URL shortening with strict validation (http/https only, no credentials,
 *    no private/internal hosts, no go.opencard.uk self-loops, punycode blocked,
 *    phishing brand-impersonation heuristics, admin-managed blocklist)
 *  - Automatic codes or custom slugs (reserved words protected), optional expiry
 *    (1d / 7d / 30d / never), 302 (default) or 301 redirects
 *  - Click counter + last-access time, locally generated QR codes (SVG, no external deps)
 *  - Optional OpenCard One sign-in (OAuth 2.0 + PKCE, public first-party client)
 *    for "my links" management; anonymous links stay manageable with a browser-stored
 *    manage token
 *  - Official OpenCard shortcut seeds (/cloud, /one, /ai, /status, /docs, /support, /blog ...)
 *  - KO/EN front-end, admin console (/admin) & admin API
 *
 * Build step (scripts/build.py) injects public/* into ASSETS and src/qr.js into QR_CODE.
 */

/*__ASSETS__*/
/*__QR__*/

const SITE_URL_DEFAULT = "https://go.opencard.uk";
const SITE_HOST = "go.opencard.uk";
const DEFAULT_ONE_ISSUER = "https://account.opencard.uk";
const DEFAULT_ONE_CLIENT_ID = "opencard-go";

const CODE_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const AUTO_CODE_LEN = 6;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/;
const MAX_URL_LEN = 2048;
const DAY_MS = 86400000;
const EXPIRY_MS = { "1d": DAY_MS, "7d": 7 * DAY_MS, "30d": 30 * DAY_MS };
const LIST_LIMIT = 30;
const MAX_OFFICIAL = 40;

/* Words that belong to the site itself and can never be claimed as a custom slug. */
const RESERVED_SLUGS = new Set([
  "api", "admin", "terms", "privacy", "robots.txt", "sitemap.xml", "health", "healthz",
  "qr", "oauth", "login", "logout", "signup", "favicon.ico", "favicon.svg", "favicon.png",
  "assets", "static", "index", "index.html", "404", "404.html", "terms.html", "privacy.html",
  "admin.html", "robots", "sitemap", "well-known", ".well-known", "go", "www", "mail", "app",
  "abuse", "report", "legal", "security", "guide", "help", "about", "contact",
]);

/* Known-malicious test hosts (Google Safe Browsing test domains) — always blocked. */
const BUILTIN_BLOCKED = [
  { domain: "malware.testing.google.test", reason: "Google Safe Browsing malware test domain" },
  { domain: "phishing.testing.google.test", reason: "Google Safe Browsing phishing test domain" },
  { domain: "testsafebrowsing.appspot.com", reason: "Google Safe Browsing test domain" },
];

/* Brand tokens used for phishing-impersonation heuristics: brand → official domains. */
const BRAND_OFFICIAL = {
  paypal: ["paypal.com", "paypal.me"],
  apple: ["apple.com", "icloud.com"],
  google: ["google.com", "google.co.kr", "gmail.com", "youtube.com", "googleusercontent.com"],
  microsoft: ["microsoft.com", "live.com", "outlook.com", "office.com", "microsoftonline.com"],
  amazon: ["amazon.com", "amazon.co.kr", "amzn.to", "amazonaws.com"],
  netflix: ["netflix.com"],
  facebook: ["facebook.com", "fb.com", "instagram.com"],
  instagram: ["instagram.com"],
  kakao: ["kakao.com", "kakaocorp.com", "kakao.co.kr", "daum.net"],
  naver: ["naver.com", "naver.me", "nid.naver.com"],
  toss: ["toss.im", "tossbank.com"],
  shinhan: ["shinhan.com", "shinhancard.com"],
  woori: ["wooribank.com", "wooricard.com"],
  citi: ["citi.com", "citibank.co.kr"],
  samsung: ["samsung.com", "samsung.co.kr"],
  hyundai: ["hyundai.com", "hyundaicard.com"],
  lotte: ["lotte.com", "lottecard.co.kr"],
  opencard: ["opencard.uk"],
  hometax: ["hometax.go.kr"],
  gov24: ["gov.kr", "gov24.go.kr"],
  binance: ["binance.com"],
  coinbase: ["coinbase.com"],
  steam: ["steampowered.com", "steamcommunity.com"],
  telegram: ["telegram.org", "t.me"],
  whatsapp: ["whatsapp.com", "wa.me"],
  dropbox: ["dropbox.com"],
};

const PHISH_WORDS = [
  "login", "signin", "verify", "verification", "secure", "security", "account", "update",
  "billing", "wallet", "recover", "recovery", "confirm", "support", "service", "center",
  "official", "check", "auth", "unlock", "banking", "password", "id",
];

/* Official OpenCard shortcuts — seeded into KV; editable from /admin. */
const OFFICIAL_SEED = [
  { code: "cloud", url: "https://cloud.opencard.uk", title: "OpenCard Cloud", titleEn: "OpenCard Cloud", description: "무료 Alpine 컨테이너 클라우드 콘솔", descriptionEn: "Free Alpine container cloud console" },
  { code: "one", url: "https://account.opencard.uk", title: "OpenCard One", titleEn: "OpenCard One", description: "OpenCard 통합 계정·로그인", descriptionEn: "OpenCard unified account and sign-in" },
  { code: "ai", url: "https://chat.opencard.uk", title: "OpenCard AI", titleEn: "OpenCard AI", description: "AI와 바로 대화하는 채팅 서비스", descriptionEn: "Chat with AI right away" },
  { code: "studio", url: "https://aiapihost.opencard.uk", title: "OpenCard AI Studio", titleEn: "OpenCard AI Studio", description: "내 API로 연결하는 AI 스튜디오", descriptionEn: "AI studio powered by your own API" },
  { code: "status", url: "https://status.opencard.uk", title: "OpenCard Status", titleEn: "OpenCard Status", description: "전체 서비스 실시간 운영 상태", descriptionEn: "Live operational status of every service" },
  { code: "support", url: "https://support.opencard.uk", title: "OpenCard Support", titleEn: "OpenCard Support", description: "고객지원·FAQ·문의 접수", descriptionEn: "Help center, FAQ and ticket support" },
  { code: "docs", url: "https://developers.opencard.uk", title: "OpenCard Developers", titleEn: "OpenCard Developers", description: "API·OAuth 문서와 공식 SDK", descriptionEn: "API & OAuth docs and official SDKs" },
  { code: "developers", url: "https://developers.opencard.uk", title: "OpenCard Developers", titleEn: "OpenCard Developers", description: "개발자 포털·OAuth 앱 등록", descriptionEn: "Developer portal and OAuth app registry" },
  { code: "blog", url: "https://blog.opencard.uk", title: "OpenCard Blog", titleEn: "OpenCard Blog", description: "OpenCard 공식 기술 블로그", descriptionEn: "The official OpenCard engineering blog" },
  { code: "paste", url: "https://paste.opencard.uk", title: "OpenCard Paste", titleEn: "OpenCard Paste", description: "코드·텍스트 공유 서비스", descriptionEn: "Share code and text instantly" },
  { code: "voice", url: "https://seoulmetrovoice.opencard.uk", title: "OpenCard Voice", titleEn: "OpenCard Voice", description: "서울 지하철 안내 음성 생성", descriptionEn: "Seoul Metro announcement voice synthesis" },
  { code: "metro", url: "https://seoulmetroscreen.opencard.uk", title: "OpenCard Metro", titleEn: "OpenCard Metro", description: "서울 지하철 안내 화면", descriptionEn: "Seoul Metro announcement screen" },
  { code: "message", url: "https://message.opencard.uk", title: "OpenCard Message", titleEn: "OpenCard Message", description: "메시지를 주고받는 메신저", descriptionEn: "Simple messenger for OpenCard" },
  { code: "pdf", url: "https://pdf.opencard.uk", title: "OpenCard PDF", titleEn: "OpenCard PDF", description: "PDF 속 텍스트 편집 도구", descriptionEn: "Edit text inside PDF files" },
  { code: "code", url: "https://codemaker.opencard.uk", title: "OpenCard Code", titleEn: "OpenCard Code", description: "AI 코드 생성 서비스", descriptionEn: "AI code generation service" },
  { code: "news", url: "https://www.joygonews.uk", title: "조이고뉴스 2", titleEn: "Joygo News 2", description: "뉴스·제보·날씨·게시판", descriptionEn: "News, reports, weather and community" },
  { code: "tv", url: "https://jegatv.joygonews.uk", title: "JEGA TV", titleEn: "JEGA TV", description: "실시간 TV·뉴스 스트리밍", descriptionEn: "Live TV and news streaming" },
  { code: "maps", url: "https://maps.opencard.uk", title: "OpenCard Maps", titleEn: "OpenCard Maps", description: "지도 서비스", descriptionEn: "OpenCard maps" },
  { code: "keepfree", url: "https://keepfree.opencard.uk", title: "OPEN ANDROID", titleEn: "OPEN ANDROID", description: "안드로이드 개방성 캠페인", descriptionEn: "Android openness campaign" },
  { code: "home", url: "https://www.opencard.uk", title: "OpenCard", titleEn: "OpenCard", description: "OpenCard 홈페이지·서비스 목록", descriptionEn: "OpenCard homepage and service directory" },
];

const ASSET_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "font-src 'self' data: https://cdn.jsdelivr.net",
  "img-src 'self' data:",
  "connect-src 'self' https://koreabrawl.duckdns.org https://account.opencard.uk https://cloudflareinsights.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function siteUrl(env) {
  return (env && env.SITE_URL) || SITE_URL_DEFAULT;
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
}

function apiError(code, ko, en, status = 400, extra = {}) {
  return json({ ok: false, error: code, message: ko, messageEn: en, ...extra }, status);
}

function issue(ko, en) {
  return { ok: false, ko, en };
}

function randomHex(bytes = 16) {
  const rnd = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(rnd, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomCode(len = AUTO_CODE_LEN) {
  const rnd = crypto.getRandomValues(new Uint8Array(len));
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[rnd[i] % CODE_ALPHABET.length];
  return s;
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function codeParam(path, prefix) {
  try {
    const raw = path.slice(prefix.length);
    if (!raw || raw.includes("/")) return "";
    return decodeURIComponent(raw).trim().toLowerCase();
  } catch (e) {
    return "";
  }
}

function validCodeShape(code) {
  return /^[a-z0-9][a-z0-9_-]{1,31}$/.test(code);
}

/* ------------------------------------------------------------------ */
/* Upstash Redis (REST) — click counters + rate limits                 */
/* ------------------------------------------------------------------ */

const REDIS_TIMEOUT_MS = 2500;
const CLICK_FLUSH_EVERY = 100; // fold pending Redis clicks into KV every N clicks (durability)

function redisConfigured(env) {
  return !!(env && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
}

// Pipelined POST to `<url>/pipeline`. Returns an array of results, or null on any failure
// (not configured, network/timeout, HTTP error, Upstash quota, Redis command error) so the
// caller can fall back to Workers KV.
async function redisPipeline(env, commands) {
  if (!redisConfigured(env)) return null;
  const base = String(env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/pipeline", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands.map((c) => c.map(String))),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length !== commands.length) return null;
    const out = [];
    for (const item of data) {
      if (!item || typeof item !== "object" || Object.prototype.hasOwnProperty.call(item, "error")) return null;
      out.push(item.result === undefined ? null : item.result);
    }
    return out;
  } catch (e) {
    return null;
  }
}

function clicksKey(code) {
  return "oc:go:clicks:" + code;
}
function lastClickKey(code) {
  return "oc:go:lastclick:" + code;
}

// Atomic INCR click counter + last-access time in Upstash. Returns the new pending delta,
// or null when Upstash is unavailable.
async function recordClickRedis(env, code) {
  const r = await redisPipeline(env, [
    ["INCR", clicksKey(code)],
    ["SET", lastClickKey(code), String(Date.now())],
  ]);
  if (!r) return null;
  const n = parseInt(r[0], 10);
  return Number.isFinite(n) ? n : null;
}

// Reads pending click deltas + last-click times for a set of codes.
async function getLiveClicks(env, codes) {
  if (!redisConfigured(env)) return null;
  const uniq = Array.from(new Set((codes || []).filter(Boolean)));
  if (!uniq.length) return { clicks: new Map(), last: new Map() };
  const r = await redisPipeline(env, [
    ["MGET", ...uniq.map(clicksKey)],
    ["MGET", ...uniq.map(lastClickKey)],
  ]);
  if (!r) return null;
  const cvals = Array.isArray(r[0]) ? r[0] : [];
  const lvals = Array.isArray(r[1]) ? r[1] : [];
  const clicks = new Map();
  const last = new Map();
  uniq.forEach((code, i) => {
    const d = parseInt(cvals[i], 10);
    if (Number.isFinite(d) && d > 0) clicks.set(code, d);
    const l = Number(lvals[i]);
    if (Number.isFinite(l) && l > 0) last.set(code, l);
  });
  return { clicks, last };
}

// Adds pending Redis clicks onto link objects in place (base KV count + Redis delta).
async function mergeLiveClicks(env, links) {
  if (!Array.isArray(links) || !links.length) return links;
  const live = await getLiveClicks(env, links.map((l) => l && l.code).filter(Boolean));
  if (!live) return links;
  for (const l of links) {
    if (!l || !l.code) continue;
    const d = live.clicks.get(l.code) || 0;
    if (d) l.clicks = (Number(l.clicks) || 0) + d;
    const lt = live.last.get(l.code) || 0;
    if (lt > (Number(l.lastClickAt) || 0)) l.lastClickAt = lt;
  }
  return links;
}

// Folds pending Redis clicks into the link object and resets the delta (caller persists to KV).
async function foldPendingClicks(env, link) {
  if (!link || !link.code) return link;
  const live = await getLiveClicks(env, [link.code]);
  if (!live) return link;
  const d = live.clicks.get(link.code) || 0;
  const lt = live.last.get(link.code) || 0;
  if (lt > (Number(link.lastClickAt) || 0)) link.lastClickAt = lt;
  if (d > 0) {
    link.clicks = (Number(link.clicks) || 0) + d;
    await redisPipeline(env, [
      ["DECRBY", clicksKey(link.code), String(d)],
      ["DEL", lastClickKey(link.code)],
    ]);
  }
  return link;
}

// Periodic durability flush: read fresh link, fold pending clicks, persist to KV.
async function flushClicks(env, code) {
  const fresh = await getLink(env, code);
  if (!fresh) return;
  const before = Number(fresh.clicks) || 0;
  await foldPendingClicks(env, fresh);
  if ((Number(fresh.clicks) || 0) !== before || fresh.lastClickAt) await putLink(env, fresh);
}

async function forgetClicks(env, code) {
  if (!code || !redisConfigured(env)) return;
  await redisPipeline(env, [
    ["DEL", clicksKey(code)],
    ["DEL", lastClickKey(code)],
  ]);
}

/* Atomic fixed-window rate limit via INCR + EXPIRE NX. Returns { allowed, count } or null. */
async function bumpRateLimit(env, key, limit, ttlSec) {
  const r = await redisPipeline(env, [
    ["INCR", key],
    ["EXPIRE", key, String(ttlSec), "NX"],
  ]);
  if (!r) return null;
  const n = parseInt(r[0], 10);
  if (!Number.isFinite(n)) return null;
  return { allowed: n <= limit, count: n };
}

/* ------------------------------------------------------------------ */
/* KV storage                                                          */
/* ------------------------------------------------------------------ */

function linkMeta(link) {
  let targetHost = "";
  try { targetHost = new URL(link.target).hostname; } catch (e) { targetHost = ""; }
  return {
    clicks: link.clicks || 0,
    createdAt: link.createdAt || 0,
    expiresAt: link.expiresAt || 0,
    official: link.official ? 1 : 0,
    ownerEmail: link.ownerEmail || "",
    targetHost: String(targetHost).slice(0, 120),
    title: String(link.title || "").slice(0, 80),
    titleEn: String(link.titleEn || "").slice(0, 80),
    seedOrder: Number.isFinite(link.seedOrder) ? link.seedOrder : 999,
  };
}

async function getLink(env, code) {
  if (!code) return null;
  try {
    return (await env.GO_KV.get("link:" + code, "json")) || null;
  } catch (e) {
    return null;
  }
}

async function putLink(env, link) {
  await env.GO_KV.put("link:" + link.code, JSON.stringify(link), { metadata: linkMeta(link) });
}

async function deleteLink(env, code) {
  await env.GO_KV.delete("link:" + code);
}

async function indexKey(sub) {
  return "owner:" + (await sha256Hex(String(sub))).slice(0, 24);
}

async function addOwnerIndex(env, sub, code) {
  if (!sub) return;
  const key = await indexKey(sub);
  let arr = [];
  try { arr = (await env.GO_KV.get(key, "json")) || []; } catch (e) { arr = []; }
  if (!Array.isArray(arr)) arr = [];
  arr = [code].concat(arr.filter((c) => c !== code));
  await env.GO_KV.put(key, JSON.stringify(arr.slice(0, 120)));
}

async function removeOwnerIndex(env, sub, code) {
  if (!sub) return;
  const key = await indexKey(sub);
  let arr = [];
  try { arr = (await env.GO_KV.get(key, "json")) || []; } catch (e) { arr = []; }
  if (!Array.isArray(arr)) return;
  const next = arr.filter((c) => c !== code);
  await env.GO_KV.put(key, JSON.stringify(next));
}

async function getBlocklist(env) {
  let extra = [];
  try {
    extra = (await env.GO_KV.get("blocklist", "json")) || [];
  } catch (e) {
    extra = [];
  }
  if (!Array.isArray(extra)) extra = [];
  return extra.map((b) => ({
    domain: String((b && b.domain) || "").toLowerCase(),
    reason: String((b && b.reason) || ""),
    addedAt: (b && b.addedAt) || null,
    builtin: !!(b && b.builtin),
  })).filter((b) => b.domain);
}

async function listAllLinkKeys(env, maxPages = 6) {
  const keys = [];
  let cursor = null;
  for (let page = 0; page < maxPages; page++) {
    let res;
    try {
      res = await env.GO_KV.list({ prefix: "link:", cursor: cursor || undefined });
    } catch (e) {
      break;
    }
    for (const k of res.keys || []) keys.push(k);
    if (res.list_complete || !res.cursor) break;
    cursor = res.cursor;
  }
  return keys;
}

/* ------------------------------------------------------------------ */
/* URL validation                                                      */
/* ------------------------------------------------------------------ */

function ipv4Private(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const p = m.slice(1).map(Number);
  if (p.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (p[2] === 0 || p[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && p[2] === 100) return true;
  if (a === 203 && b === 0 && p[2] === 113) return true;
  if (a >= 224) return true;
  return false;
}

function ipv6Private(host) {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!h.includes(":")) return false;
  if (h === "::" || h === "::1") return true;
  if (/^f[cd]/.test(h)) return true;
  if (/^fe[89ab]/.test(h)) return true;
  if (/^ff/.test(h)) return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(h);
  if (mapped && ipv4Private(mapped[1])) return true;
  const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    if (ipv4Private(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
  }
  return false;
}

function isIpLiteral(host) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[") || host.includes(":");
}

function validateTarget(raw, blockedList) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return issue("단축할 URL을 입력해 주세요.", "Enter a URL to shorten.");
  if (s.length > MAX_URL_LEN) {
    return issue(`URL이 너무 길어요. 최대 ${MAX_URL_LEN}자까지 지원해요.`, `The URL is too long. Maximum ${MAX_URL_LEN} characters.`);
  }
  if (!/^https?:\/\//i.test(s)) {
    return issue("http:// 또는 https://로 시작하는 주소만 단축할 수 있어요.", "Only http:// and https:// URLs can be shortened.");
  }
  let u;
  try {
    u = new URL(s);
  } catch (e) {
    return issue("올바른 URL 형식이 아니에요.", "That is not a valid URL.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return issue("http:// 또는 https://로 시작하는 주소만 단축할 수 있어요.", "Only http:// and https:// URLs can be shortened.");
  }
  if (u.username || u.password) {
    return issue("아이디·비밀번호가 포함된 주소는 단축할 수 없어요.", "URLs containing a username or password cannot be shortened.");
  }
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253) return issue("올바른 URL 형식이 아니에요.", "That is not a valid URL.");

  if (host === SITE_HOST || host.endsWith("." + SITE_HOST)) {
    return issue("go.opencard.uk로 다시 연결되는 주소는 단축할 수 없어요.", "URLs that point back to go.opencard.uk cannot be shortened.");
  }
  if (/[^a-z0-9.\-:\[\]]/.test(host) || host.includes("xn--")) {
    return issue("유니코드(퓨니코드) 도메인은 피싱 방지를 위해 단축할 수 없어요.", "Internationalized (punycode) domains are not allowed to prevent phishing.");
  }

  if (isIpLiteral(host)) {
    if (ipv4Private(host) || ipv6Private(host)) {
      return issue("내부·사설 네트워크 주소는 단축할 수 없어요.", "Private or internal network addresses cannot be shortened.");
    }
  } else {
    if (!host.includes(".")) {
      return issue("내부 호스트 이름은 단축할 수 없어요.", "Internal host names cannot be shortened.");
    }
    if (/(^|\.)(localhost|local|internal|home\.arpa|lan|intranet|corp|localdomain)$/.test(host)) {
      return issue("내부·사설 네트워크 주소는 단축할 수 없어요.", "Private or internal network addresses cannot be shortened.");
    }
    const labels = host.split(".");
    if (labels.some((l) => !l || l.length > 63 || !/^[a-z0-9-]+$/.test(l) || l.startsWith("-") || l.endsWith("-"))) {
      return issue("올바른 URL 형식이 아니에요.", "That is not a valid URL.");
    }
    if (!/^[a-z]{2,}$/.test(labels[labels.length - 1])) {
      return issue("올바른 URL 형식이 아니에요.", "That is not a valid URL.");
    }
  }

  const allBlocked = BUILTIN_BLOCKED.concat(blockedList || []);
  for (const b of allBlocked) {
    const d = String(b.domain || "").toLowerCase().replace(/^\.+|\.+$/g, "");
    if (d && (host === d || host.endsWith("." + d))) {
      return issue("차단 목록에 등록된 도메인이에요.", "This domain is on the blocked list.");
    }
  }

  // Phishing / brand-impersonation heuristic.
  const hostLabels = host.split(".");
  for (const brand of Object.keys(BRAND_OFFICIAL)) {
    const official = BRAND_OFFICIAL[brand];
    if (official.some((d) => host === d || host.endsWith("." + d))) continue;
    if (!hostLabels.some((l) => l.includes(brand))) continue;
    const parts = hostLabels.flatMap((l) => l.split("-"));
    const brandPart = parts.some((p) => p === brand || p.startsWith(brand));
    if (!brandPart) continue;
    const hasPhishWord = hostLabels.some((l) => PHISH_WORDS.some((w) => l.includes(w)));
    if (hasPhishWord || parts.length > 1) {
      return issue("피싱으로 의심되는 도메인이에요. 공식 도메인인지 확인해 주세요.", "This domain looks like a phishing impersonation. Please check that you are using the official domain.");
    }
  }

  return { ok: true, url: u.toString(), host };
}

function validateSlug(raw) {
  const s = String(raw == null ? "" : raw).trim().toLowerCase();
  if (!s) return { ok: true, slug: "" };
  if (RESERVED_SLUGS.has(s)) {
    return issue("예약된 단어는 슬러그로 사용할 수 없어요.", "That word is reserved and cannot be used as a slug.");
  }
  if (s.length < 2 || s.length > 32 || !SLUG_RE.test(s)) {
    return issue("커스텀 슬러그는 2~32자의 영문 소문자·숫자·-·_ 조합이어야 해요.", "Custom slug must be 2–32 characters of lowercase letters, digits, - or _.");
  }
  return { ok: true, slug: s };
}

function parseExpiry(value, now = Date.now()) {
  const v = String(value == null ? "none" : value).trim().toLowerCase();
  if (v === "" || v === "none" || v === "never" || v === "0" || v === "null") return { ok: true, expiresAt: null };
  if (EXPIRY_MS[v]) return { ok: true, expiresAt: now + EXPIRY_MS[v] };
  return issue("만료 기간은 1일, 7일, 30일, 만료 없음 중에서 선택해 주세요.", "Expiry must be one of 1 day, 7 days, 30 days or never.");
}

function parseRedirectType(value) {
  if (value === undefined || value === null || value === "") return { ok: true, type: 302 };
  const n = Number(value);
  if (n === 301 || n === 302) return { ok: true, type: n };
  return issue("리다이렉트 방식은 302 또는 301만 지원해요.", "Redirect type must be 302 or 301.");
}

function publicLink(link, extra) {
  return {
    code: link.code,
    shortUrl: siteUrl({}) + "/" + link.code,
    target: link.target,
    createdAt: link.createdAt || null,
    expiresAt: link.expiresAt || null,
    clicks: link.clicks || 0,
    lastClickAt: link.lastClickAt || null,
    redirectType: link.redirectType === 301 ? 301 : 302,
    official: !!link.official,
    title: link.title || null,
    titleEn: link.titleEn || null,
    description: link.description || null,
    descriptionEn: link.descriptionEn || null,
    ownerEmail: link.ownerEmail || null,
    expired: !!(link.expiresAt && link.expiresAt <= Date.now()),
    ...(extra || {}),
  };
}

function publicLinkWithSite(env, link, extra) {
  const out = publicLink(link, extra);
  out.shortUrl = siteUrl(env) + "/" + link.code;
  return out;
}

/* ------------------------------------------------------------------ */
/* Auth: admin token, manage token, OpenCard One bearer token          */
/* ------------------------------------------------------------------ */

function adminTokenFrom(request) {
  const auth = request.headers.get("Authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  if (m) return m[1].trim();
  return (request.headers.get("X-Admin-Token") || "").trim();
}

function isAdmin(request, env) {
  const expected = env.GO_ADMIN_TOKEN || "";
  if (!expected) return false;
  return safeEqual(adminTokenFrom(request), expected);
}

function manageTokenFrom(request, url) {
  const h = request.headers.get("X-Manage-Token") || "";
  if (h) return h.trim();
  const q = url && url.searchParams ? url.searchParams.get("token") : "";
  return q ? q.trim() : "";
}

async function canManageLink(request, env, url, link, admin) {
  if (admin) return true;
  const mt = manageTokenFrom(request, url);
  if (mt && link.manageHash) {
    const h = await sha256Hex(mt);
    if (safeEqual(h, link.manageHash)) return { ok: true, via: "manage" };
  }
  const auth = request.headers.get("Authorization") || "";
  if (/^Bearer\s+/i.test(auth)) {
    const user = await oneUser(request, env);
    if (user && link.owner && link.owner === user.sub) return { ok: true, via: "one", user };
    return { ok: false, user, invalidToken: !user };
  }
  return { ok: false, user: null, invalidToken: false };
}

async function oneUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  if (!m) return null;
  const token = m[1].trim();
  if (!token || token.length > 4096) return null;
  const issuer = (env && env.ONE_ISSUER) || DEFAULT_ONE_ISSUER;
  try {
    const res = await fetch(issuer + "/oauth/userinfo", {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (!res.ok) return null;
    const info = await res.json();
    if (!info || !info.sub) return null;
    return {
      sub: String(info.sub),
      email: String(info.email || ""),
      name: String(info.name || ""),
      picture: String(info.picture || ""),
      source: String(info.source || ""),
      linked: Array.isArray(info.linked_services) ? info.linked_services : [],
    };
  } catch (e) {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Rate limiting (per isolate, per IP)                                 */
/* ------------------------------------------------------------------ */

const rateBuckets = new Map();

function clientIp(request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  );
}

function rateCount(ip, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const arr = (rateBuckets.get(ip) || []).filter((t) => t > now - windowMs);
  if (arr.length) rateBuckets.set(ip, arr); else rateBuckets.delete(ip);
  return arr.length;
}

function rateHit(ip, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const arr = (rateBuckets.get(ip) || []).filter((t) => t > now - windowMs);
  arr.push(now);
  rateBuckets.set(ip, arr);
  if (rateBuckets.size > 4000) {
    for (const [k, v] of rateBuckets) {
      if (!v.some((t) => t > now - windowMs)) rateBuckets.delete(k);
    }
  }
}

const CREATE_RATE_MAX = 120;
const SHORTEN_WINDOW_SEC = 600; // 10 minutes, same window as the in-memory fallback
const ADMIN_FAIL_MAX = 30; // failed admin sign-in attempts per IP per 10 minutes
const ADMIN_FAIL_WINDOW_SEC = 600;
const adminFailBuckets = new Map(); // in-memory fallback when Upstash is unavailable

// Returns true when the failed admin attempt is allowed (not over the limit).
async function allowedAdminFail(env, ip) {
  const rl = await bumpRateLimit(env, "oc:go:rl:admin:" + ip, ADMIN_FAIL_MAX, ADMIN_FAIL_WINDOW_SEC);
  if (rl) return rl.allowed;
  const now = Date.now();
  const arr = (adminFailBuckets.get(ip) || []).filter((t) => t > now - ADMIN_FAIL_WINDOW_SEC * 1000);
  arr.push(now);
  adminFailBuckets.set(ip, arr);
  if (adminFailBuckets.size > 4000) {
    for (const [k, v] of adminFailBuckets) {
      if (!v.some((t) => t > now - ADMIN_FAIL_WINDOW_SEC * 1000)) adminFailBuckets.delete(k);
    }
  }
  return arr.length <= ADMIN_FAIL_MAX;
}

/* ------------------------------------------------------------------ */
/* Shorten / links API                                                 */
/* ------------------------------------------------------------------ */

function readJson(request) {
  return request.json().then((b) => (b && typeof b === "object" ? b : {})).catch(() => ({}));
}

async function handleShorten(request, env, url) {
  const ip = clientIp(request);
  // Rate limit lives in Upstash Redis (atomic INCR + EXPIRE NX); fall back to the
  // per-isolate in-memory window if Upstash is unavailable.
  const rl = await bumpRateLimit(env, "oc:go:rl:shorten:" + ip, CREATE_RATE_MAX, SHORTEN_WINDOW_SEC);
  let rateViaMemory = false;
  if (rl) {
    if (!rl.allowed) {
      return apiError("rate_limited", "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.", "Too many requests. Please try again in a few minutes.", 429);
    }
  } else {
    rateViaMemory = true;
    if (rateCount(ip) >= CREATE_RATE_MAX) {
      return apiError("rate_limited", "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.", "Too many requests. Please try again in a few minutes.", 429);
    }
  }
  const body = await readJson(request);
  const blocked = await getBlocklist(env);
  const v = validateTarget(body.url, blocked);
  if (!v.ok) return apiError("invalid_url", v.ko, v.en, 400);

  const sv = validateSlug(body.slug);
  if (!sv.ok) {
    const code = /예약/.test(sv.ko) ? "reserved_slug" : "invalid_slug";
    return apiError(code, sv.ko, sv.en, 400);
  }
  const ev = parseExpiry(body.expiresIn !== undefined ? body.expiresIn : body.expiry);
  if (!ev.ok) return apiError("invalid_expiry", ev.ko, ev.en, 400);
  const tv = parseRedirectType(body.redirectType !== undefined ? body.redirectType : body.type);
  if (!tv.ok) return apiError("invalid_redirect_type", tv.ko, tv.en, 400);

  let user = null;
  if (request.headers.get("Authorization")) {
    user = await oneUser(request, env);
    if (!user) {
      return apiError("invalid_token", "OpenCard One 로그인 세션이 만료됐어요. 다시 로그인해 주세요.", "Your OpenCard One session has expired. Please sign in again.", 401);
    }
  }

  const now = Date.now();
  let code = "";
  if (sv.slug) {
    code = sv.slug;
    const existing = await getLink(env, code);
    if (existing) {
      return apiError("slug_taken", `이미 사용 중인 슬러그예요: /${code}`, `That slug is already taken: /${code}`, 409);
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const candidate = randomCode(AUTO_CODE_LEN);
      if (RESERVED_SLUGS.has(candidate)) continue;
      const existing = await getLink(env, candidate);
      if (!existing) { code = candidate; break; }
    }
    if (!code) {
      return apiError("code_generation_failed", "짧은 주소를 만들지 못했어요. 다시 시도해 주세요.", "Could not generate a short code. Please try again.", 500);
    }
  }

  const manageToken = randomHex(24);
  const manageHash = await sha256Hex(manageToken);
  const link = {
    code,
    target: v.url,
    createdAt: now,
    expiresAt: ev.expiresAt,
    clicks: 0,
    lastClickAt: null,
    redirectType: tv.type,
    owner: user ? user.sub : null,
    ownerEmail: user ? user.email : null,
    ownerName: user ? user.name : null,
    manageHash,
    official: false,
    title: null,
    titleEn: null,
    description: null,
    descriptionEn: null,
  };
  await putLink(env, link);
  if (user) await addOwnerIndex(env, user.sub, code);
  if (rateViaMemory) rateHit(ip);

  const outLink = publicLinkWithSite(env, link, { canManage: true });
  return json({
    ok: true,
    link: outLink,
    shortUrl: outLink.shortUrl,
    qrUrl: siteUrl(env) + "/qr/" + code,
    manageToken,
    anonymous: !user,
  }, 201);
}

async function handleListMine(request, env) {
  const user = await oneUser(request, env);
  if (!user) {
    return apiError("invalid_token", "OpenCard One 로그인이 필요해요.", "OpenCard One sign-in is required.", 401);
  }
  const key = await indexKey(user.sub);
  let codes = [];
  try { codes = (await env.GO_KV.get(key, "json")) || []; } catch (e) { codes = []; }
  if (!Array.isArray(codes)) codes = [];
  codes = codes.slice(0, LIST_LIMIT);
  const links = await Promise.all(codes.map((c) => getLink(env, c)));
  const out = [];
  for (const l of links) {
    if (l && l.owner === user.sub) out.push(publicLinkWithSite(env, l, { canManage: true }));
  }
  await mergeLiveClicks(env, out);
  out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return json({
    ok: true,
    user: { sub: user.sub, email: user.email, name: user.name, picture: user.picture, source: user.source },
    links: out,
    limit: LIST_LIMIT,
  });
}

async function handleGetLink(request, env, url, code) {
  const link = await getLink(env, code);
  if (!link) return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
  const admin = isAdmin(request, env);
  const perm = await canManageLink(request, env, url, link, admin);
  if (perm && perm.invalidToken) {
    return apiError("invalid_token", "OpenCard One 로그인 세션이 만료됐어요. 다시 로그인해 주세요.", "Your OpenCard One session has expired. Please sign in again.", 401);
  }
  const canManage = admin || (perm && perm.ok) || false;
  const out = publicLinkWithSite(env, link, { canManage });
  await mergeLiveClicks(env, [out]);
  return json({ ok: true, link: out, canManage });
}

async function handlePatchLink(request, env, url, code) {
  const link = await getLink(env, code);
  if (!link) return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
  const admin = isAdmin(request, env);
  const perm = await canManageLink(request, env, url, link, admin);
  if (perm && perm.invalidToken && !admin) {
    return apiError("invalid_token", "OpenCard One 로그인 세션이 만료됐어요. 다시 로그인해 주세요.", "Your OpenCard One session has expired. Please sign in again.", 401);
  }
  if (!admin && !(perm && perm.ok)) {
    return apiError("forbidden", "이 링크를 수정할 권한이 없어요.", "You do not have permission to edit this link.", 403);
  }
  if (link.official && !admin) {
    return apiError("official_protected", "공식 단축 링크는 관리자만 수정할 수 있어요.", "Official shortcuts can only be edited by an admin.", 403);
  }
  const body = await readJson(request);
  if (body.url !== undefined) {
    const blocked = await getBlocklist(env);
    const v = validateTarget(body.url, blocked);
    if (!v.ok) return apiError("invalid_url", v.ko, v.en, 400);
    link.target = v.url;
  }
  if (body.expiresIn !== undefined || body.expiry !== undefined) {
    const ev = parseExpiry(body.expiresIn !== undefined ? body.expiresIn : body.expiry);
    if (!ev.ok) return apiError("invalid_expiry", ev.ko, ev.en, 400);
    link.expiresAt = ev.expiresAt;
  }
  if (body.redirectType !== undefined || body.type !== undefined) {
    const tv = parseRedirectType(body.redirectType !== undefined ? body.redirectType : body.type);
    if (!tv.ok) return apiError("invalid_redirect_type", tv.ko, tv.en, 400);
    link.redirectType = tv.type;
  }
  if (admin) {
    if (typeof body.title === "string") link.title = body.title.trim().slice(0, 80) || null;
    if (typeof body.titleEn === "string") link.titleEn = body.titleEn.trim().slice(0, 80) || null;
    if (typeof body.description === "string") link.description = body.description.trim().slice(0, 200) || null;
    if (typeof body.descriptionEn === "string") link.descriptionEn = body.descriptionEn.trim().slice(0, 200) || null;
  }
  // Fold pending Redis clicks into the persisted KV count before rewriting the link.
  await foldPendingClicks(env, link);
  await putLink(env, link);
  return json({ ok: true, link: publicLinkWithSite(env, link, { canManage: true }) });
}

async function handleDeleteLink(request, env, url, code) {
  const link = await getLink(env, code);
  if (!link) return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
  const admin = isAdmin(request, env);
  const perm = await canManageLink(request, env, url, link, admin);
  if (perm && perm.invalidToken && !admin) {
    return apiError("invalid_token", "OpenCard One 로그인 세션이 만료됐어요. 다시 로그인해 주세요.", "Your OpenCard One session has expired. Please sign in again.", 401);
  }
  if (!admin && !(perm && perm.ok)) {
    return apiError("forbidden", "이 링크를 삭제할 권한이 없어요.", "You do not have permission to delete this link.", 403);
  }
  if (link.official && !admin) {
    return apiError("official_protected", "공식 단축 링크는 삭제할 수 없어요.", "Official shortcuts cannot be deleted.", 403);
  }
  await deleteLink(env, code);
  if (link.owner) await removeOwnerIndex(env, link.owner, code);
  await forgetClicks(env, code);
  return json({ ok: true, deleted: code });
}

async function getOfficialIndex(env) {
  let idx = null;
  try { idx = await env.GO_KV.get("official:index", "json"); } catch (e) { idx = null; }
  if (!Array.isArray(idx)) {
    // Fallback: rebuild from KV list metadata (may lag up to 60s after a write).
    const keys = await listAllLinkKeys(env, 2);
    idx = keys.filter((k) => k.metadata && k.metadata.official)
      .sort((a, b) => (Number(a.metadata.seedOrder) || 999) - (Number(b.metadata.seedOrder) || 999) || a.name.localeCompare(b.name))
      .map((k) => k.name.slice(5));
  }
  return idx.filter((c) => typeof c === "string" && validCodeShape(c));
}

async function putOfficialIndex(env, codes) {
  await env.GO_KV.put("official:index", JSON.stringify(codes.slice(0, MAX_OFFICIAL)));
}

async function handleOfficialList(env) {
  const codes = (await getOfficialIndex(env)).slice(0, MAX_OFFICIAL);
  const links = await Promise.all(codes.map((c) => getLink(env, c)));
  const out = [];
  for (const l of links) {
    if (l && l.official) out.push(publicLinkWithSite(env, l, { seedOrder: l.seedOrder || 0 }));
  }
  out.sort((a, b) => (Number.isFinite(a.seedOrder) ? a.seedOrder : 999) - (Number.isFinite(b.seedOrder) ? b.seedOrder : 999) || a.code.localeCompare(b.code));
  const clean = out.map(({ seedOrder, ...rest }) => rest);
  await mergeLiveClicks(env, clean);
  return json({ ok: true, links: clean });
}

async function handlePublicStats(env) {
  const keys = await listAllLinkKeys(env, 4);
  const now = Date.now();
  let totalLinks = 0, totalClicks = 0, officialLinks = 0, activeLinks = 0;
  for (const k of keys) {
    const m = k.metadata || {};
    totalLinks++;
    totalClicks += Number(m.clicks) || 0;
    if (m.official) officialLinks++;
    if (!m.expiresAt || Number(m.expiresAt) > now) activeLinks++;
  }
  const live = await getLiveClicks(env, keys.map((k) => k.name.slice(5)));
  if (live) for (const d of live.clicks.values()) totalClicks += d;
  return json({ ok: true, stats: { totalLinks, totalClicks, officialLinks, activeLinks } });
}

/* ------------------------------------------------------------------ */
/* QR code endpoint                                                    */
/* ------------------------------------------------------------------ */

async function handleQr(env, code, download) {
  const link = await getLink(env, code);
  if (!link || (link.expiresAt && link.expiresAt <= Date.now())) {
    return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
  }
  const text = siteUrl(env) + "/" + code;
  const svg = qrSvg(text, { size: download ? 1024 : 512, margin: 4, fg: "#000000", bg: "#ffffff" });
  if (!svg) return apiError("qr_too_long", "QR 코드를 만들 수 없어요.", "Could not generate a QR code.", 500);
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
  };
  if (download) headers["Content-Disposition"] = `attachment; filename="opencard-go-${code}.svg"`;
  return new Response(svg, { status: 200, headers });
}

/* ------------------------------------------------------------------ */
/* Admin API                                                           */
/* ------------------------------------------------------------------ */

async function seedOfficial(env) {
  const now = Date.now();
  let count = 0;
  for (let i = 0; i < OFFICIAL_SEED.length; i++) {
    const s = OFFICIAL_SEED[i];
    const existing = await getLink(env, s.code);
    const link = existing ? {
      ...existing,
      target: s.url,
      title: s.title,
      titleEn: s.titleEn,
      description: s.description || null,
      descriptionEn: s.descriptionEn || null,
      official: true,
      expiresAt: null,
      redirectType: 302,
      seedOrder: i,
    } : {
      code: s.code,
      target: s.url,
      createdAt: now,
      expiresAt: null,
      clicks: 0,
      lastClickAt: null,
      redirectType: 302,
      owner: null,
      ownerEmail: null,
      ownerName: null,
      manageHash: null,
      official: true,
      title: s.title,
      titleEn: s.titleEn,
      description: s.description || null,
      descriptionEn: s.descriptionEn || null,
      seedOrder: i,
    };
    await putLink(env, link);
    count++;
  }
  await putOfficialIndex(env, OFFICIAL_SEED.map((s) => s.code));
  return count;
}

async function handleAdmin(request, env, url) {
  if (!isAdmin(request, env)) {
    // Failed admin sign-in attempts are rate limited per IP (Upstash, in-memory fallback).
    const allowed = await allowedAdminFail(env, clientIp(request));
    if (!allowed) {
      return apiError("rate_limited", "관리자 로그인 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.", "Too many admin sign-in attempts. Please try again later.", 429);
    }
    return apiError("unauthorized", "관리자 토큰이 필요해요.", "Admin token required.", 401);
  }
  const method = request.method.toUpperCase();
  const path = url.pathname;

  if (path === "/api/admin/overview" && method === "GET") {
    const keys = await listAllLinkKeys(env, 8);
    const now = Date.now();
    const byCode = new Map();
    for (const k of keys) {
      const m = k.metadata || {};
      const code = k.name.slice(5);
      const expired = !!(m.expiresAt && Number(m.expiresAt) <= now);
      byCode.set(code, {
        code,
        clicks: Number(m.clicks) || 0,
        createdAt: m.createdAt || null,
        expiresAt: m.expiresAt || null,
        official: !!m.official,
        ownerEmail: m.ownerEmail || null,
        targetHost: m.targetHost || "",
        title: m.title || null,
        titleEn: m.titleEn || null,
        seedOrder: Number.isFinite(m.seedOrder) ? m.seedOrder : 999,
        expired,
      });
    }
    // Official links come from the index so recent admin edits show up immediately
    // (KV list results can lag up to 60 seconds behind writes).
    const officialCodes = (await getOfficialIndex(env)).slice(0, MAX_OFFICIAL);
    const officialLinks = await Promise.all(officialCodes.map((c) => getLink(env, c)));
    for (const l of officialLinks) {
      if (!l || !l.official) continue;
      let host = "";
      try { host = new URL(l.target).hostname; } catch (e) { host = ""; }
      byCode.set(l.code, {
        code: l.code,
        clicks: Number(l.clicks) || 0,
        createdAt: l.createdAt || null,
        expiresAt: l.expiresAt || null,
        official: true,
        ownerEmail: null,
        targetHost: host,
        title: l.title || null,
        titleEn: l.titleEn || null,
        seedOrder: Number.isFinite(l.seedOrder) ? l.seedOrder : 999,
        expired: !!(l.expiresAt && l.expiresAt <= now),
      });
    }
    const links = Array.from(byCode.values());
    // Add the live click deltas held in Upstash Redis on top of the KV base counts.
    await mergeLiveClicks(env, links);
    let totalClicks = 0, officialLinksCount = 0, activeLinks = 0, expiredLinks = 0;
    for (const l of links) {
      totalClicks += l.clicks;
      if (l.official) officialLinksCount++;
      if (l.expiresAt) { if (l.expired) expiredLinks++; else activeLinks++; } else activeLinks++;
    }
    links.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const blocklist = await getBlocklist(env);
    return json({
      ok: true,
      stats: {
        totalLinks: links.length,
        totalClicks,
        officialLinks: officialLinksCount,
        activeLinks,
        expiredLinks,
      },
      links: links.slice(0, 400),
      blocklist: BUILTIN_BLOCKED.map((b) => ({ ...b, builtin: true })).concat(blocklist),
    });
  }

  if (path === "/api/admin/official" && method === "POST") {
    const body = await readJson(request);
    const rawCode = String(body.code || body.slug || "").trim().toLowerCase();
    const cv = validateSlug(rawCode);
    if (!cv.ok || !cv.slug) return apiError("invalid_slug", cv.ko || "슬러그가 필요해요.", cv.en || "A slug is required.", 400);
    const blocked = await getBlocklist(env);
    const v = validateTarget(body.url, blocked);
    if (!v.ok) return apiError("invalid_url", v.ko, v.en, 400);
    const tv = parseRedirectType(body.redirectType);
    if (!tv.ok) return apiError("invalid_redirect_type", tv.ko, tv.en, 400);
    const code = cv.slug;
    const existing = await getLink(env, code);
    const now = Date.now();
    const link = existing ? {
      ...existing,
      target: v.url,
      redirectType: tv.type,
      official: true,
      expiresAt: null,
      owner: null,
      ownerEmail: null,
      ownerName: null,
      manageHash: existing.official ? existing.manageHash : null,
      title: String(body.title || "").trim().slice(0, 80) || existing.title || null,
      titleEn: String(body.titleEn || "").trim().slice(0, 80) || existing.titleEn || null,
      description: body.description !== undefined ? String(body.description).trim().slice(0, 200) || null : existing.description || null,
      descriptionEn: body.descriptionEn !== undefined ? String(body.descriptionEn).trim().slice(0, 200) || null : existing.descriptionEn || null,
      seedOrder: existing.official ? (existing.seedOrder || 0) : 900,
    } : {
      code,
      target: v.url,
      createdAt: now,
      expiresAt: null,
      clicks: 0,
      lastClickAt: null,
      redirectType: tv.type,
      owner: null,
      ownerEmail: null,
      ownerName: null,
      manageHash: null,
      official: true,
      title: String(body.title || "").trim().slice(0, 80) || null,
      titleEn: String(body.titleEn || "").trim().slice(0, 80) || null,
      description: String(body.description || "").trim().slice(0, 200) || null,
      descriptionEn: String(body.descriptionEn || "").trim().slice(0, 200) || null,
      seedOrder: 900,
    };
    await putLink(env, link);
    const idx = await getOfficialIndex(env);
    if (!idx.includes(code)) { idx.push(code); await putOfficialIndex(env, idx); }
    return json({ ok: true, link: publicLinkWithSite(env, link) }, existing ? 200 : 201);
  }

  if (path === "/api/admin/seed" && method === "POST") {
    const count = await seedOfficial(env);
    return json({ ok: true, count });
  }

  if (path.startsWith("/api/admin/link/") && method === "DELETE") {
    const code = codeParam(path, "/api/admin/link/");
    if (!code) return apiError("invalid_code", "코드가 필요해요.", "A link code is required.", 400);
    const link = await getLink(env, code);
    if (!link) return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
    await deleteLink(env, code);
    if (link.owner) await removeOwnerIndex(env, link.owner, code);
    await forgetClicks(env, code);
    if (link.official) {
      const idx = await getOfficialIndex(env);
      await putOfficialIndex(env, idx.filter((c) => c !== code));
    }
    return json({ ok: true, deleted: code });
  }

  if (path === "/api/admin/blocklist" || path.startsWith("/api/admin/blocklist/")) {
    let list = [];
    try { list = (await env.GO_KV.get("blocklist", "json")) || []; } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    if (method === "POST" && path === "/api/admin/blocklist") {
      const body = await readJson(request);
      let domain = String(body.domain || "").trim().toLowerCase();
      domain = domain.replace(/^https?:\/\//, "").split("/")[0].split(":")[0].replace(/^\.+|\.+$/g, "");
      if (!domain || domain.length > 253 || !/^[a-z0-9.-]+$/.test(domain) || !domain.includes(".")) {
        return apiError("invalid_domain", "올바른 도메인을 입력해 주세요. (예: example.com)", "Enter a valid domain (e.g. example.com).", 400);
      }
      const reason = String(body.reason || "").trim().slice(0, 120);
      if (!list.some((b) => String(b.domain).toLowerCase() === domain)) {
        list.unshift({ domain, reason, addedAt: new Date().toISOString() });
        await env.GO_KV.put("blocklist", JSON.stringify(list));
      }
      return json({ ok: true, blocklist: BUILTIN_BLOCKED.map((b) => ({ ...b, builtin: true })).concat(list) });
    }
    if (method === "DELETE" && path.startsWith("/api/admin/blocklist/")) {
      const domain = codeParam(path, "/api/admin/blocklist/");
      if (!domain) return apiError("invalid_domain", "도메인이 필요해요.", "A domain is required.", 400);
      list = list.filter((b) => String(b.domain).toLowerCase() !== domain);
      await env.GO_KV.put("blocklist", JSON.stringify(list));
      return json({ ok: true, blocklist: BUILTIN_BLOCKED.map((b) => ({ ...b, builtin: true })).concat(list) });
    }
  }

  return apiError("not_found", "관리자 API를 찾을 수 없어요.", "Admin API endpoint not found.", 404);
}

/* ------------------------------------------------------------------ */
/* Redirect & pages                                                    */
/* ------------------------------------------------------------------ */

/* Upstash unavailable: original KV click counter (read-modify-write). */
async function recordClickKv(env, code) {
  const link = await getLink(env, code);
  if (!link) return;
  if (link.expiresAt && link.expiresAt <= Date.now()) return;
  link.clicks = (Number(link.clicks) || 0) + 1;
  link.lastClickAt = Date.now();
  await putLink(env, link);
}

/* Click counting: atomic INCR in Upstash Redis (no KV write per click). Every
 * CLICK_FLUSH_EVERY-th click the pending delta is folded into the KV base count; reads add the
 * Redis delta on top. If Upstash is unavailable, fall back to the original KV counter. */
async function recordClick(env, code, knownLink) {
  const link = knownLink || (await getLink(env, code));
  if (!link) return;
  if (link.expiresAt && link.expiresAt <= Date.now()) return;
  const n = await recordClickRedis(env, code);
  if (n !== null) {
    if (n > 0 && n % CLICK_FLUSH_EVERY === 0) {
      try { await flushClicks(env, code); } catch (e) { /* best effort */ }
    }
    return;
  }
  await queueRecordClick(env, code);
}

/* Per-code write queue: serialises click read-modify-write inside one isolate
 * so quick bursts do not lose increments to concurrent KV writes. */
const clickQueues = new Map();
function queueRecordClick(env, code) {
  const prev = clickQueues.get(code) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => recordClickKv(env, code));
  clickQueues.set(code, next);
  next.catch(() => {}).then(() => {
    if (clickQueues.get(code) === next) clickQueues.delete(code);
  });
  return next;
}

function infoPage(status, badge, koTitle, enTitle, koMsg, enMsg, includeHomeLink) {
  const linkHtml = includeHomeLink
    ? '<a class="btn primary" href="/">OpenCard Go 홈으로 · Go home</a>'
    : '<a class="btn primary" href="/">OpenCard Go 홈으로 · Go home</a>';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${badge} · OpenCard Go</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="/" aria-label="OpenCard Go">
      <span class="brand-mark" aria-hidden="true">${BRAND_ICON_SVG}</span>
      <span class="brand-text"><strong>OpenCard Go</strong><span class="brand-sub">go.opencard.uk</span></span>
    </a>
    <nav class="topnav"><a class="topnav-link" href="https://www.opencard.uk" target="_blank" rel="noopener">OpenCard 홈</a></nav>
  </div>
</header>
<main class="wrap">
  <section class="card hero info-hero">
    <div class="info-badge">${badge}</div>
    <h1>${koTitle}</h1>
    <p class="info-en">${enTitle}</p>
    <p class="muted">${koMsg}</p>
    <p class="muted">${enMsg}</p>
    ${linkHtml}
  </section>
</main>
<footer>
  <div class="wrap footer-inner">
    <nav class="footer-links"><a href="https://www.opencard.uk" target="_blank" rel="noopener">www.opencard.uk</a><a href="/terms">이용약관 · Terms</a><a href="/privacy">개인정보처리방침 · Privacy</a></nav>
    <span class="footer-copy">© 2026 OpenCard · go.opencard.uk</span>
  </div>
</footer>
</body>
</html>`;
}

const BRAND_ICON_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55"/></svg>';

function serveAsset(pathname, env) {
  let key = pathname === "/" ? "/index.html" : pathname;
  if (key === "/terms") key = "/terms.html";
  else if (key === "/privacy") key = "/privacy.html";
  else if (key === "/admin") key = "/admin.html";
  else if (key === "/admin/") key = "/admin.html";
  else if (key === "/oauth/callback" || key === "/oauth/callback/") key = "/index.html";
  else if (key === "/404") key = "/404.html";
  const body = ASSETS[key];
  if (body === undefined) return null;
  const ext = (key.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
  const type = ASSET_TYPES[ext] || "application/octet-stream";
  const isHtml = ext === ".html";
  const headers = {
    "Content-Type": type,
    "Cache-Control": isHtml || ext === ".txt" || ext === ".xml" ? "no-cache" : "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
  if (isHtml) headers["Content-Security-Policy"] = CSP;
  return new Response(body, { status: 200, headers });
}

async function handleFetch(request, env, ctx) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname;

  if (method === "OPTIONS" && (path === "/api" || path.startsWith("/api/"))) {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token, X-Manage-Token",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (path === "/api/health" && (method === "GET" || method === "HEAD")) {
    return json({ ok: true, service: "opencard-go", time: new Date().toISOString() });
  }

  if (path === "/api/shorten" && method === "POST") {
    return handleShorten(request, env, url);
  }
  if (path === "/api/links" && method === "GET") {
    return handleListMine(request, env);
  }
  if (path === "/api/official" && method === "GET") {
    return handleOfficialList(env);
  }
  if (path === "/api/stats" && method === "GET") {
    return handlePublicStats(env);
  }
  if (path.startsWith("/api/link/")) {
    const code = codeParam(path, "/api/link/");
    if (!code) return apiError("invalid_code", "단축 코드가 필요해요.", "A short code is required.", 400);
    if (method === "GET") return handleGetLink(request, env, url, code);
    if (method === "PATCH") return handlePatchLink(request, env, url, code);
    if (method === "DELETE") return handleDeleteLink(request, env, url, code);
    return apiError("method_not_allowed", "허용되지 않은 메서드예요.", "Method not allowed.", 405);
  }
  if (path.startsWith("/api/admin/") || path === "/api/admin") {
    return handleAdmin(request, env, url);
  }
  if (path === "/api" || path.startsWith("/api/")) {
    return apiError("not_found", "API 경로를 찾을 수 없어요.", "API endpoint not found.", 404);
  }

  if (path.startsWith("/qr/") && (method === "GET" || method === "HEAD")) {
    let rest = path.slice(4);
    let download = false;
    if (rest.endsWith(".svg")) rest = rest.slice(0, -4);
    if (rest.endsWith("/download")) { download = true; rest = rest.slice(0, -9); }
    const code = decodeURIComponent(rest).trim().toLowerCase();
    if (!validCodeShape(code)) return apiError("not_found", "단축 링크를 찾을 수 없어요.", "Short link not found.", 404);
    return handleQr(env, code, download);
  }

  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const asset = serveAsset(path, env);
  if (asset) return asset;

  // Redirect path: /:code
  const seg = path.slice(1);
  if (seg && !seg.includes("/")) {
    let code;
    try { code = decodeURIComponent(seg).trim().toLowerCase(); } catch (e) { code = ""; }
    if (validCodeShape(code) && !RESERVED_SLUGS.has(code)) {
      const link = await getLink(env, code);
      if (link) {
        if (link.expiresAt && link.expiresAt <= Date.now()) {
          if (ctx && ctx.waitUntil) ctx.waitUntil(Promise.all([deleteLink(env, code).catch(() => {}), forgetClicks(env, code).catch(() => {})]));
          return new Response(
            infoPage(410, "410 · 만료됨", "만료된 단축 링크예요", "This short link has expired",
              "이 링크는 만료 기간이 지나 더 이상 연결되지 않아요.", "This link has passed its expiry date and no longer redirects.", true),
            { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": CSP, "Referrer-Policy": "no-referrer" } }
          );
        }
        try { await recordClick(env, code, link); } catch (e) { /* best effort */ }
        const status = link.redirectType === 301 ? 301 : 302;
        return new Response(null, {
          status,
          headers: {
            Location: link.target,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
          },
        });
      }
    }
  }

  const nf = ASSETS["/404.html"];
  if (nf) {
    return new Response(nf, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": CSP },
    });
  }
  return new Response("Not Found", { status: 404 });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handleFetch(request, env, ctx);
    } catch (e) {
      return json({ ok: false, error: "internal_error", message: String(e && e.message ? e.message : e) }, 500);
    }
  },
};
