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

const ASSETS = {"/404.html": "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<meta name=\"robots\" content=\"noindex\">\n<title>404 · OpenCard Go</title>\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/styles.css\">\n</head>\n<body>\n<header class=\"topbar\">\n  <div class=\"wrap topbar-inner\">\n    <a class=\"brand\" href=\"/\" aria-label=\"OpenCard Go\">\n      <span class=\"brand-mark\" aria-hidden=\"true\">\n        <svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <span class=\"brand-text\"><strong>OpenCard Go</strong><span class=\"brand-sub\">404</span></span>\n    </a>\n    <nav class=\"topnav\"><a class=\"topnav-link\" href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\">OpenCard 홈</a></nav>\n  </div>\n</header>\n<main class=\"wrap\">\n  <section class=\"card hero info-hero\">\n    <div class=\"info-badge\">404 · 찾을 수 없음</div>\n    <h1>단축 링크를 찾을 수 없어요</h1>\n    <p class=\"info-en\">Short link not found</p>\n    <p class=\"muted\">주소가 잘못되었거나 삭제·만료된 단축 링크예요. 새로 만들거나 공식 단축 링크를 확인해 보세요.</p>\n    <p class=\"muted\">The address may be mistyped, or the link was deleted or expired. Create a new one or check the official shortcuts.</p>\n    <a class=\"btn primary\" href=\"/\">OpenCard Go 홈으로 · Go home</a>\n  </section>\n</main>\n<footer>\n  <div class=\"wrap footer-inner\">\n    <nav class=\"footer-links\" aria-label=\"Footer\">\n      <a href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\">www.opencard.uk</a>\n      <a href=\"https://status.opencard.uk\" target=\"_blank\" rel=\"noopener\">Status</a>\n      <a href=\"/terms\">이용약관 · Terms</a>\n      <a href=\"/privacy\">개인정보처리방침 · Privacy</a>\n    </nav>\n    <span class=\"footer-copy\">© 2026 OpenCard · go.opencard.uk</span>\n  </div>\n</footer>\n<script src=\"/maint.js\" defer></script>\n</body>\n</html>\n", "/admin.html": "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>관리자 콘솔 · OpenCard Go</title>\n<meta name=\"description\" content=\"OpenCard Go (go.opencard.uk) 관리자 콘솔 — 공식 단축 링크, 전체 링크 통계, 차단 도메인 관리.\">\n<meta name=\"robots\" content=\"noindex, nofollow\">\n<meta name=\"theme-color\" content=\"#060a13\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/styles.css\">\n</head>\n<body>\n<header class=\"topbar\">\n  <div class=\"wrap topbar-inner\">\n    <a class=\"brand\" href=\"/\" aria-label=\"OpenCard Go\">\n      <span class=\"brand-mark\" aria-hidden=\"true\">\n        <svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <span class=\"brand-text\">\n        <strong>OpenCard Go</strong>\n        <span class=\"brand-sub\" data-i18n=\"adminSub\">관리자 콘솔</span>\n      </span>\n    </a>\n    <nav class=\"topnav\" aria-label=\"Main\">\n      <a class=\"topnav-link\" href=\"/\" data-i18n=\"navService\">서비스로 돌아가기</a>\n      <div class=\"lang-switch\" role=\"group\" aria-label=\"Language / 언어\">\n        <button type=\"button\" data-lang=\"ko\" aria-pressed=\"true\">KO</button>\n        <button type=\"button\" data-lang=\"en\" aria-pressed=\"false\">EN</button>\n      </div>\n    </nav>\n  </div>\n</header>\n\n<main class=\"admin-wrap\">\n  <section id=\"loginPanel\" class=\"login-panel\">\n    <div class=\"card\">\n      <h1 data-i18n=\"loginTitle\">관리자 로그인</h1>\n      <p data-i18n=\"loginDesc\">GO_ADMIN_TOKEN(볼트에 저장된 관리자 토큰)을 입력하세요. 토큰은 이 탭의 sessionStorage에만 보관됩니다.</p>\n      <form id=\"loginForm\" novalidate>\n        <div class=\"field\">\n          <label for=\"adminToken\" data-i18n=\"tokenLabel\">관리자 토큰</label>\n          <input type=\"password\" id=\"adminToken\" autocomplete=\"off\" placeholder=\"GO_ADMIN_TOKEN\">\n        </div>\n        <div class=\"admin-row\">\n          <button type=\"submit\" class=\"btn primary\" data-i18n=\"loginBtn\">로그인</button>\n          <button type=\"button\" class=\"btn\" id=\"logoutAdminBtn\" data-i18n=\"logoutBtn\">로그아웃</button>\n        </div>\n        <p class=\"admin-msg\" id=\"loginMsg\" role=\"status\" aria-live=\"polite\"></p>\n      </form>\n    </div>\n  </section>\n\n  <section id=\"dashPanel\" class=\"hidden\">\n    <div class=\"section-head\" style=\"margin-top:0\">\n      <h1 style=\"margin:0;font-size:21px;font-weight:800;letter-spacing:-.03em\" data-i18n=\"dashTitle\">관리자 콘솔</h1>\n      <div class=\"admin-row\" style=\"margin-top:0\">\n        <button type=\"button\" class=\"btn sm\" id=\"refreshBtn\" data-i18n=\"refreshBtn\">새로고침</button>\n        <button type=\"button\" class=\"btn sm danger\" id=\"logoutDashBtn\" data-i18n=\"logoutBtn\">로그아웃</button>\n      </div>\n    </div>\n\n    <div class=\"admin-stats\">\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"stLinks\">전체 링크</span><strong id=\"adTotal\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"stClicks\">누적 클릭</span><strong id=\"adClicks\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"stOfficial\">공식 링크</span><strong id=\"adOfficial\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"stBlocked\">차단 도메인</span><strong id=\"adBlocked\">—</strong></div>\n    </div>\n    <p class=\"admin-msg\" id=\"adminMsg\" role=\"status\" aria-live=\"polite\"></p>\n\n    <div class=\"admin-panel\">\n      <h2 data-i18n=\"officialTitle\">공식 단축 링크 관리</h2>\n      <div class=\"card\">\n        <form id=\"officialForm\" class=\"form-grid\" novalidate>\n          <div class=\"field\">\n            <label for=\"offCode\" data-i18n=\"fCode\">슬러그 (go.opencard.uk/…)</label>\n            <input type=\"text\" id=\"offCode\" maxlength=\"32\" placeholder=\"cloud\" autocomplete=\"off\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offUrl\" data-i18n=\"fUrl\">연결할 URL</label>\n            <input type=\"text\" id=\"offUrl\" placeholder=\"https://cloud.opencard.uk\" autocomplete=\"off\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offTitle\" data-i18n=\"fTitle\">제목 (KO)</label>\n            <input type=\"text\" id=\"offTitle\" maxlength=\"80\" placeholder=\"OpenCard Cloud\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offTitleEn\" data-i18n=\"fTitleEn\">제목 (EN)</label>\n            <input type=\"text\" id=\"offTitleEn\" maxlength=\"80\" placeholder=\"OpenCard Cloud\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offDesc\" data-i18n=\"fDesc\">설명 (KO, 선택)</label>\n            <input type=\"text\" id=\"offDesc\" maxlength=\"200\" placeholder=\"무료 Alpine 컨테이너 클라우드 콘솔\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offDescEn\" data-i18n=\"fDescEn\">설명 (EN, 선택)</label>\n            <input type=\"text\" id=\"offDescEn\" maxlength=\"200\" placeholder=\"Free Alpine container cloud console\">\n          </div>\n          <div class=\"field\">\n            <label for=\"offType\" data-i18n=\"fType\">리다이렉트</label>\n            <select id=\"offType\"><option value=\"302\">302</option><option value=\"301\">301</option></select>\n          </div>\n          <div class=\"field\" style=\"display:flex;align-items:flex-end;gap:8px\">\n            <button type=\"submit\" class=\"btn primary\" id=\"offSaveBtn\" data-i18n=\"fSave\">저장</button>\n            <button type=\"button\" class=\"btn\" id=\"offResetBtn\" data-i18n=\"fReset\">초기화</button>\n          </div>\n        </form>\n        <div id=\"officialAdminList\" style=\"margin-top:14px\"></div>\n      </div>\n    </div>\n\n    <div class=\"admin-panel\">\n      <h2 data-i18n=\"allTitle\">전체 단축 링크</h2>\n      <div class=\"card\">\n        <div class=\"admin-row\" style=\"margin-top:0;margin-bottom:10px\">\n          <input type=\"text\" id=\"linkSearch\" placeholder=\"코드·도메인·이메일 검색\" style=\"flex:1 1 220px;background:rgba(6,10,19,.6);border:1px solid var(--border-strong);border-radius:10px;color:var(--text);font:inherit;font-size:14px;padding:9px 11px;outline:none\" autocomplete=\"off\">\n          <span class=\"muted small\" id=\"linkCount\"></span>\n        </div>\n        <div class=\"table-head\">\n          <div data-i18n=\"thCode\">코드</div><div data-i18n=\"thTarget\">대상 도메인</div><div data-i18n=\"thOwner\">소유자</div><div style=\"text-align:right\" data-i18n=\"thClicks\">클릭</div><div data-i18n=\"thCreated\">생성</div><div style=\"text-align:right\" data-i18n=\"thActions\">작업</div>\n        </div>\n        <div id=\"allLinksList\"></div>\n      </div>\n    </div>\n\n    <div class=\"admin-panel\">\n      <h2 data-i18n=\"blockTitle\">차단 도메인 목록</h2>\n      <div class=\"card\">\n        <form id=\"blockForm\" class=\"admin-row\" style=\"margin-top:0\" novalidate>\n          <input type=\"text\" id=\"blockDomain\" placeholder=\"example.com\" style=\"flex:1 1 180px;background:rgba(6,10,19,.6);border:1px solid var(--border-strong);border-radius:10px;color:var(--text);font:inherit;font-size:14px;padding:9px 11px;outline:none\" autocomplete=\"off\">\n          <input type=\"text\" id=\"blockReason\" placeholder=\"사유 (선택)\" style=\"flex:2 1 220px;background:rgba(6,10,19,.6);border:1px solid var(--border-strong);border-radius:10px;color:var(--text);font:inherit;font-size:14px;padding:9px 11px;outline:none\" autocomplete=\"off\">\n          <button type=\"submit\" class=\"btn primary\" data-i18n=\"blockAdd\">도메인 차단</button>\n        </form>\n        <div id=\"blockList\" style=\"margin-top:12px\"></div>\n      </div>\n    </div>\n\n    <div class=\"admin-panel\">\n      <h2 data-i18n=\"toolsTitle\">도구</h2>\n      <div class=\"card\">\n        <div class=\"admin-row\" style=\"margin-top:0\">\n          <button type=\"button\" class=\"btn\" id=\"seedBtn\" data-i18n=\"seedBtn\">공식 링크 시드 다시 적용</button>\n          <span class=\"muted small\" data-i18n=\"seedHint\">OFFICIAL_SEED의 20개 공식 단축 링크를 다시 반영합니다. 기존 클릭 수는 유지됩니다.</span>\n        </div>\n      </div>\n    </div>\n  </section>\n</main>\n\n<div class=\"toast\" id=\"toast\" role=\"status\" aria-live=\"polite\"></div>\n<script src=\"/admin.js\"></script>\n</body>\n</html>\n", "/admin.js": "/* OpenCard Go — admin console (go.opencard.uk/admin) */\n(function () {\n  'use strict';\n\n  var LANG_KEY = 'oc_go_lang';\n  var ADMIN_KEY = 'oc_go_admin';\n\n  var I18N = {\n    ko: {\n      adminSub: '관리자 콘솔',\n      navService: '서비스로 돌아가기',\n      loginTitle: '관리자 로그인',\n      loginDesc: 'GO_ADMIN_TOKEN(볼트에 저장된 관리자 토큰)을 입력하세요. 토큰은 이 탭의 sessionStorage에만 보관됩니다.',\n      tokenLabel: '관리자 토큰',\n      loginBtn: '로그인',\n      logoutBtn: '로그아웃',\n      dashTitle: '관리자 콘솔',\n      refreshBtn: '새로고침',\n      stLinks: '전체 링크',\n      stClicks: '누적 클릭',\n      stOfficial: '공식 링크',\n      stBlocked: '차단 도메인',\n      officialTitle: '공식 단축 링크 관리',\n      fCode: '슬러그 (go.opencard.uk/…)',\n      fUrl: '연결할 URL',\n      fTitle: '제목 (KO)',\n      fTitleEn: '제목 (EN)',\n      fDesc: '설명 (KO, 선택)',\n      fDescEn: '설명 (EN, 선택)',\n      fType: '리다이렉트',\n      fSave: '저장',\n      fReset: '초기화',\n      allTitle: '전체 단축 링크',\n      thCode: '코드',\n      thTarget: '대상 도메인',\n      thOwner: '소유자',\n      thClicks: '클릭',\n      thCreated: '생성',\n      thActions: '작업',\n      blockTitle: '차단 도메인 목록',\n      blockAdd: '도메인 차단',\n      toolsTitle: '도구',\n      seedBtn: '공식 링크 시드 다시 적용',\n      seedHint: 'OFFICIAL_SEED의 20개 공식 단축 링크를 다시 반영합니다. 기존 클릭 수는 유지됩니다.',\n      searchPh: '코드·도메인·이메일 검색',\n      blockPh: 'example.com',\n      blockReasonPh: '사유 (선택)',\n      ownerOfficial: '공식',\n      ownerAnon: '익명',\n      expired: '만료됨',\n      active: '활성',\n      edit: '수정',\n      del: '삭제',\n      copy: '복사',\n      open: '열기',\n      builtin: '기본 차단',\n      noLinks: '표시할 링크가 없어요.',\n      noBlocked: '추가로 차단된 도메인이 없어요.',\n      tokenMissing: '관리자 토큰을 입력해 주세요.',\n      tokenWrong: '토큰이 올바르지 않아요.',\n      saved: '저장했어요.',\n      deleted: '삭제했어요.',\n      seeded: '공식 링크 시드를 다시 적용했어요.',\n      confirmDelete: '이 링크를 삭제할까요?',\n      confirmDeleteOfficial: '공식 단축 링크를 삭제할까요? (시드로 복구할 수 있어요)',\n      confirmUnblock: '차단을 해제할까요?',\n      copied: '복사했어요!',\n      error: '오류가 발생했어요.',\n      confirmDeleteBlock: '차단 목록에서 이 도메인을 제거할까요?',\n    },\n    en: {\n      adminSub: 'Admin console',\n      navService: 'Back to service',\n      loginTitle: 'Admin sign-in',\n      loginDesc: 'Enter GO_ADMIN_TOKEN (admin token stored in the vault). The token is kept only in this tab\\'s sessionStorage.',\n      tokenLabel: 'Admin token',\n      loginBtn: 'Sign in',\n      logoutBtn: 'Sign out',\n      dashTitle: 'Admin console',\n      refreshBtn: 'Refresh',\n      stLinks: 'Total links',\n      stClicks: 'Total clicks',\n      stOfficial: 'Official links',\n      stBlocked: 'Blocked domains',\n      officialTitle: 'Official shortcuts',\n      fCode: 'Slug (go.opencard.uk/…)',\n      fUrl: 'Destination URL',\n      fTitle: 'Title (KO)',\n      fTitleEn: 'Title (EN)',\n      fDesc: 'Description (KO, optional)',\n      fDescEn: 'Description (EN, optional)',\n      fType: 'Redirect',\n      fSave: 'Save',\n      fReset: 'Clear',\n      allTitle: 'All short links',\n      thCode: 'Code',\n      thTarget: 'Target host',\n      thOwner: 'Owner',\n      thClicks: 'Clicks',\n      thCreated: 'Created',\n      thActions: 'Actions',\n      blockTitle: 'Blocked domains',\n      blockAdd: 'Block domain',\n      toolsTitle: 'Tools',\n      seedBtn: 'Re-apply official seed',\n      seedHint: 'Re-applies the 20 official shortcuts from OFFICIAL_SEED. Existing click counts are preserved.',\n      searchPh: 'Search code, host or email',\n      blockPh: 'example.com',\n      blockReasonPh: 'Reason (optional)',\n      ownerOfficial: 'Official',\n      ownerAnon: 'Anonymous',\n      expired: 'Expired',\n      active: 'Active',\n      edit: 'Edit',\n      del: 'Delete',\n      copy: 'Copy',\n      open: 'Open',\n      builtin: 'Built-in',\n      noLinks: 'No links to show.',\n      noBlocked: 'No additional blocked domains.',\n      tokenMissing: 'Enter the admin token.',\n      tokenWrong: 'That token is not valid.',\n      saved: 'Saved.',\n      deleted: 'Deleted.',\n      seeded: 'Official seed re-applied.',\n      confirmDelete: 'Delete this link?',\n      confirmDeleteOfficial: 'Delete this official shortcut? (You can restore it with the seed.)',\n      confirmUnblock: 'Remove this domain from the blocklist?',\n      copied: 'Copied!',\n      error: 'Something went wrong.',\n      confirmDeleteBlock: 'Remove this domain from the blocklist?',\n    },\n  };\n\n  function detectLang() {\n    try {\n      var q = new URLSearchParams(location.search).get('lang');\n      if (q === 'ko' || q === 'en') return q;\n      var s = localStorage.getItem(LANG_KEY);\n      if (s === 'ko' || s === 'en') return s;\n    } catch (e) { /* ignore */ }\n    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];\n    return /^ko/i.test(langs[0] || '') ? 'ko' : 'en';\n  }\n\n  var lang = detectLang();\n  function t(key) {\n    var d = I18N[lang] || I18N.ko;\n    return d[key] !== undefined ? d[key] : (I18N.ko[key] !== undefined ? I18N.ko[key] : key);\n  }\n  function $(id) { return document.getElementById(id); }\n  function esc(s) {\n    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {\n      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' })[c];\n    });\n  }\n  function pad2(n) { return String(n).padStart(2, '0'); }\n  function fmtTime(ms) {\n    if (!ms) return '—';\n    var d = new Date(Number(ms));\n    if (isNaN(d.getTime())) return '—';\n    var y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate(), hh = pad2(d.getHours()), mm = pad2(d.getMinutes());\n    if (lang === 'en') {\n      var mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];\n      return mons[d.getMonth()] + ' ' + da + ', ' + y + ' ' + hh + ':' + mm;\n    }\n    return y + '. ' + mo + '. ' + da + '. ' + hh + ':' + mm;\n  }\n  function fmtNum(n) {\n    var v = Number(n) || 0;\n    try { return v.toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US'); } catch (e) { return String(v); }\n  }\n\n  var toastTimer = null;\n  function toast(msg, kind) {\n    var el = $('toast');\n    if (!el) return;\n    el.textContent = msg;\n    el.className = 'toast show' + (kind ? ' ' + kind : '');\n    clearTimeout(toastTimer);\n    toastTimer = setTimeout(function () { el.className = 'toast' + (kind ? ' ' + kind : ''); }, 3000);\n  }\n\n  function getToken() {\n    try { return sessionStorage.getItem(ADMIN_KEY) || ''; } catch (e) { return ''; }\n  }\n  function setToken(v) {\n    try { if (v) sessionStorage.setItem(ADMIN_KEY, v); else sessionStorage.removeItem(ADMIN_KEY); } catch (e) { /* ignore */ }\n  }\n\n  function adminApi(path, opts) {\n    opts = opts || {};\n    var headers = { 'Accept': 'application/json', 'Authorization': 'Bearer ' + getToken() };\n    if (opts.json !== undefined) headers['Content-Type'] = 'application/json';\n    var init = { method: opts.method || 'GET', headers: headers };\n    if (opts.json !== undefined) init.body = JSON.stringify(opts.json);\n    return fetch(path, init).then(function (res) {\n      return res.json().catch(function () { return {}; }).then(function (d) { d._status = res.status; return d; });\n    });\n  }\n\n  var state = { overview: null, search: '' };\n\n  function applyLang() {\n    document.documentElement.lang = lang;\n    document.querySelectorAll('[data-i18n]').forEach(function (el) {\n      var key = el.getAttribute('data-i18n');\n      var d = I18N[lang] || I18N.ko;\n      if (d[key] !== undefined) el.textContent = d[key];\n    });\n    document.querySelectorAll('.lang-switch button').forEach(function (b) {\n      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');\n    });\n    document.title = (lang === 'en' ? 'Admin console' : '관리자 콘솔') + ' · OpenCard Go';\n    if ($('linkSearch')) $('linkSearch').placeholder = t('searchPh');\n    if ($('blockDomain')) $('blockDomain').placeholder = t('blockPh');\n    if ($('blockReason')) $('blockReason').placeholder = t('blockReasonPh');\n    renderAll();\n  }\n\n  function showMsg(id, msg, kind) {\n    var el = $(id);\n    if (!el) return;\n    el.textContent = msg || '';\n    el.className = 'admin-msg' + (kind ? ' ' + kind : '');\n  }\n\n  function showLogin() {\n    $('loginPanel').classList.remove('hidden');\n    $('dashPanel').classList.add('hidden');\n  }\n  function showDash() {\n    $('loginPanel').classList.add('hidden');\n    $('dashPanel').classList.remove('hidden');\n  }\n\n  function loadOverview() {\n    return adminApi('/api/admin/overview').then(function (d) {\n      if (d._status === 401 || d.error === 'unauthorized') {\n        setToken('');\n        showLogin();\n        showMsg('loginMsg', t('tokenWrong'), 'err');\n        return;\n      }\n      if (!d.ok) { toast(d.message || t('error'), 'err'); return; }\n      state.overview = d;\n      showDash();\n      renderAll();\n    }).catch(function () { toast(t('error'), 'err'); });\n  }\n\n  function renderAll() {\n    var ov = state.overview;\n    if (!ov) return;\n    $('adTotal').textContent = fmtNum(ov.stats.totalLinks);\n    $('adClicks').textContent = fmtNum(ov.stats.totalClicks);\n    $('adOfficial').textContent = fmtNum(ov.stats.officialLinks);\n    $('adBlocked').textContent = fmtNum((ov.blocklist || []).length);\n    renderOfficialAdmin(ov);\n    renderAllLinks(ov);\n    renderBlocklist(ov);\n  }\n\n  function renderOfficialAdmin(ov) {\n    var box = $('officialAdminList');\n    if (!box) return;\n    var list = (ov.links || []).filter(function (l) { return l.official; });\n    list.sort(function (a, b) { return (a.seedOrder == null ? 999 : a.seedOrder) - (b.seedOrder == null ? 999 : b.seedOrder) || a.code.localeCompare(b.code); });\n    if (!list.length) { box.innerHTML = '<div class=\"empty-line\">' + esc(t('noLinks')) + '</div>'; return; }\n    var html = '';\n    list.forEach(function (l) {\n      html += '<div class=\"admin-item\">' +\n        '<div class=\"ai-head\"><code>go.opencard.uk/' + esc(l.code) + '</code>' +\n        '<span class=\"pill info\">' + esc(t('ownerOfficial')) + '</span>' +\n        '<span class=\"muted\">' + esc((lang === 'en' ? l.titleEn : l.title) || l.title || '') + '</span>' +\n        '<span class=\"spacer\"></span>' +\n        '<button type=\"button\" class=\"mini-btn\" data-off-edit=\"' + esc(l.code) + '\">' + esc(t('edit')) + '</button>' +\n        '<button type=\"button\" class=\"mini-btn\" data-off-copy=\"' + esc(l.code) + '\">' + esc(t('copy')) + '</button>' +\n        '<button type=\"button\" class=\"mini-btn danger\" data-off-del=\"' + esc(l.code) + '\">' + esc(t('del')) + '</button></div>' +\n        '<div class=\"ai-sub\">→ ' + esc(l.targetHost || '') + ' · ' + fmtNum(l.clicks) + ' ' + (lang === 'en' ? 'clicks' : '클릭') + '</div></div>';\n    });\n    box.innerHTML = html;\n    box.querySelectorAll('[data-off-edit]').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var code = b.getAttribute('data-off-edit');\n        var item = state.overview.links.find(function (l) { return l.code === code; });\n        if (!item) return;\n        $('offCode').value = item.code;\n        $('offUrl').value = 'https://' + (item.targetHost || '');\n        $('offTitle').value = item.title || '';\n        $('offTitleEn').value = item.titleEn || '';\n        $('offDesc').value = '';\n        $('offDescEn').value = '';\n        $('offCode').focus();\n        window.scrollTo({ top: 0, behavior: 'smooth' });\n      });\n    });\n    box.querySelectorAll('[data-off-copy]').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var code = b.getAttribute('data-off-copy');\n        navigator.clipboard && navigator.clipboard.writeText(location.origin + '/' + code).then(function () { toast(t('copied'), 'ok'); }).catch(function () {});\n      });\n    });\n    box.querySelectorAll('[data-off-del]').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var code = b.getAttribute('data-off-del');\n        if (!window.confirm(t('confirmDeleteOfficial'))) return;\n        adminApi('/api/admin/link/' + encodeURIComponent(code), { method: 'DELETE' }).then(function (d) {\n          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');\n        });\n      });\n    });\n  }\n\n  function renderAllLinks(ov) {\n    var box = $('allLinksList');\n    if (!box) return;\n    var q = (state.search || '').trim().toLowerCase();\n    var list = (ov.links || []).filter(function (l) {\n      if (!q) return true;\n      return (l.code || '').toLowerCase().includes(q) || (l.targetHost || '').toLowerCase().includes(q) || (l.ownerEmail || '').toLowerCase().includes(q);\n    });\n    $('linkCount').textContent = fmtNum(list.length) + ' / ' + fmtNum((ov.links || []).length);\n    if (!list.length) { box.innerHTML = '<div class=\"empty-line\">' + esc(t('noLinks')) + '</div>'; return; }\n    var html = '';\n    list.forEach(function (l) {\n      var owner = l.official ? '<span class=\"pill info\">' + esc(t('ownerOfficial')) + '</span>' : (l.ownerEmail ? esc(l.ownerEmail) : '<span class=\"pill neutral\">' + esc(t('ownerAnon')) + '</span>');\n      var when = l.expiresAt && l.expiresAt <= Date.now() ? '<span class=\"pill bad\">' + esc(t('expired')) + '</span>' : '<span class=\"pill ok\">' + esc(t('active')) + '</span>';\n      html += '<div class=\"link-table-row\">' +\n        '<div class=\"code\">/' + esc(l.code) + '</div>' +\n        '<div class=\"ellip\" title=\"' + esc(l.targetHost || '') + '\">' + esc(l.targetHost || '') + '</div>' +\n        '<div class=\"ellip\">' + owner + ' ' + when + '</div>' +\n        '<div class=\"num\">' + fmtNum(l.clicks) + '</div>' +\n        '<div>' + esc(fmtTime(l.createdAt)) + '</div>' +\n        '<div class=\"actions\"><a class=\"mini-btn\" href=\"/' + esc(l.code) + '\" target=\"_blank\" rel=\"noopener\">' + esc(t('open')) + '</a>' +\n        '<button type=\"button\" class=\"mini-btn danger\" data-del-code=\"' + esc(l.code) + '\">' + esc(t('del')) + '</button></div></div>';\n    });\n    box.innerHTML = html;\n    box.querySelectorAll('[data-del-code]').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var code = b.getAttribute('data-del-code');\n        if (!window.confirm(t('confirmDelete'))) return;\n        adminApi('/api/admin/link/' + encodeURIComponent(code), { method: 'DELETE' }).then(function (d) {\n          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');\n        });\n      });\n    });\n  }\n\n  function renderBlocklist(ov) {\n    var box = $('blockList');\n    if (!box) return;\n    var list = ov.blocklist || [];\n    if (!list.length) { box.innerHTML = '<div class=\"empty-line\">' + esc(t('noBlocked')) + '</div>'; return; }\n    var html = '';\n    list.forEach(function (b) {\n      html += '<div class=\"admin-item\"><div class=\"ai-head\"><code>' + esc(b.domain) + '</code>' +\n        (b.builtin ? '<span class=\"pill neutral\">' + esc(t('builtin')) + '</span>' : '') +\n        '<span class=\"muted\">' + esc(b.reason || '') + '</span><span class=\"spacer\"></span>' +\n        (b.builtin ? '' : '<button type=\"button\" class=\"mini-btn danger\" data-unblock=\"' + esc(b.domain) + '\">' + esc(t('del')) + '</button>') +\n        '</div></div>';\n    });\n    box.innerHTML = html;\n    box.querySelectorAll('[data-unblock]').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var domain = b.getAttribute('data-unblock');\n        if (!window.confirm(t('confirmUnblock'))) return;\n        adminApi('/api/admin/blocklist/' + encodeURIComponent(domain), { method: 'DELETE' }).then(function (d) {\n          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');\n        });\n      });\n    });\n  }\n\n  function init() {\n    document.querySelectorAll('.lang-switch button').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var nl = b.getAttribute('data-lang');\n        if (nl === lang) return;\n        lang = nl;\n        try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }\n        applyLang();\n      });\n    });\n\n    $('loginForm').addEventListener('submit', function (e) {\n      e.preventDefault();\n      var tok = $('adminToken').value.trim();\n      if (!tok) { showMsg('loginMsg', t('tokenMissing'), 'err'); return; }\n      setToken(tok);\n      showMsg('loginMsg', '');\n      loadOverview().then(function () { $('adminToken').value = ''; });\n    });\n    $('logoutAdminBtn').addEventListener('click', function () { setToken(''); $('adminToken').value = ''; showLogin(); });\n    $('logoutDashBtn').addEventListener('click', function () { setToken(''); showLogin(); });\n    $('refreshBtn').addEventListener('click', function () { loadOverview(); toast(t('refreshBtn'), 'ok'); });\n    $('linkSearch').addEventListener('input', function () { state.search = $('linkSearch').value; if (state.overview) renderAllLinks(state.overview); });\n\n    $('offResetBtn').addEventListener('click', function () {\n      ['offCode', 'offUrl', 'offTitle', 'offTitleEn', 'offDesc', 'offDescEn'].forEach(function (id) { $(id).value = ''; });\n      $('offType').value = '302';\n    });\n    $('officialForm').addEventListener('submit', function (e) {\n      e.preventDefault();\n      var payload = {\n        code: $('offCode').value.trim(),\n        url: $('offUrl').value.trim(),\n        title: $('offTitle').value.trim(),\n        titleEn: $('offTitleEn').value.trim(),\n        description: $('offDesc').value.trim(),\n        descriptionEn: $('offDescEn').value.trim(),\n        redirectType: Number($('offType').value || 302),\n      };\n      if (!payload.code || !payload.url) { toast(t('error'), 'err'); return; }\n      adminApi('/api/admin/official', { method: 'POST', json: payload }).then(function (d) {\n        if (d.ok) { toast(t('saved'), 'ok'); $('offResetBtn').click(); loadOverview(); }\n        else toast((lang === 'en' ? d.messageEn : d.message) || t('error'), 'err');\n      });\n    });\n\n    $('blockForm').addEventListener('submit', function (e) {\n      e.preventDefault();\n      var domain = $('blockDomain').value.trim();\n      if (!domain) return;\n      adminApi('/api/admin/blocklist', { method: 'POST', json: { domain: domain, reason: $('blockReason').value.trim() } }).then(function (d) {\n        if (d.ok) { toast(t('saved'), 'ok'); $('blockDomain').value = ''; $('blockReason').value = ''; loadOverview(); }\n        else toast((lang === 'en' ? d.messageEn : d.message) || t('error'), 'err');\n      });\n    });\n\n    $('seedBtn').addEventListener('click', function () {\n      adminApi('/api/admin/seed', { method: 'POST' }).then(function (d) {\n        if (d.ok) { toast(t('seeded'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');\n      });\n    });\n\n    applyLang();\n    if (getToken()) loadOverview(); else showLogin();\n  }\n\n  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);\n  else init();\n})();\n", "/app.js": "/* OpenCard Go — go.opencard.uk front-end */\n(function () {\n  'use strict';\n\n  var LANG_KEY = 'oc_go_lang';\n  var SESSION_KEY = 'oc_go_session';\n  var PKCE_KEY = 'oc_go_pkce';\n  var LOCAL_KEY = 'oc_go_links';\n  var ONE_ISSUER = 'https://account.opencard.uk';\n  var ONE_CLIENT_ID = 'opencard-go';\n  var ONE_SCOPE = 'openid email profile';\n\n  var I18N = {\n    ko: {\n      brandSub: '짧은 링크 서비스',\n      navHome: 'OpenCard 홈',\n      navStatus: '상태',\n      loginOne: 'OpenCard One로 로그인',\n      logout: '로그아웃',\n      heroTitleA: '긴 주소를 ',\n      heroTitleB: '짧은 한 줄로',\n      heroSub: 'OpenCard Go는 OpenCard의 공식 단축 URL 서비스예요. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수와 QR 코드까지 한 번에 챙겨요.',\n      statLinks: '만들어진 링크',\n      statClicks: '누적 리다이렉트',\n      statOfficial: '공식 단축 링크',\n      statActive: '활성 링크',\n      urlLabel: '긴 주소 (URL)',\n      shortenBtn: '짧게 만들기',\n      slugLabel: '커스텀 슬러그 (선택)',\n      expiryLabel: '만료 기간',\n      expNone: '만료 없음',\n      exp1d: '1일',\n      exp7d: '7일',\n      exp30d: '30일',\n      typeLabel: '리다이렉트',\n      type302: '302 · 임시 이동 (통계 권장)',\n      type301: '301 · 영구 이동',\n      formHint: 'http://, https:// 주소만 단축할 수 있어요. 피싱·악성 의심 도메인, 내부 네트워크 주소, go.opencard.uk로 돌아오는 주소는 차단돼요.',\n      resultReady: '단축 링크가 만들어졌어요',\n      resultCopy: '복사',\n      resultOpen: '열기',\n      resultQr: 'QR 코드 SVG 다운로드',\n      resultClicks: '클릭 수',\n      resultLast: '최근 접속',\n      resultNever: '아직 없음',\n      resultDelete: '삭제',\n      resultType: '리다이렉트',\n      targetLabel: '연결된 주소',\n      qrCaption: '스캔하면 열려요',\n      resultAnon: '이 브라우저에 관리 토큰이 저장됐어요. 로그인 없이도 아래 ‘내 단축 링크’에서 통계 확인·삭제가 가능해요. OpenCard One으로 로그인하면 어느 기기에서든 관리할 수 있어요.',\n      resultOwned: 'OpenCard One 계정에 저장됐어요. 어느 기기에서든 ‘내 단축 링크’에서 관리할 수 있어요.',\n      featuresTitle: '왜 OpenCard Go?',\n      feat1t: '짧고 기억하기 쉬운 주소',\n      feat1d: '긴 URL을 go.opencard.uk/코드로 줄여요. 커스텀 슬러그로 브랜드·이벤트 주소도 만들 수 있어요.',\n      feat2t: '외부 의존 없는 QR 코드',\n      feat2d: '모든 단축 링크의 QR 코드를 서버에서 SVG로 바로 만들어 다운로드할 수 있어요.',\n      feat3t: '클릭 수·최근 접속 통계',\n      feat3d: '리다이렉트 횟수와 최근 접속 시각을 기록하고, OpenCard One으로 로그인해 내 링크를 관리해요.',\n      feat4t: '피싱·악성 링크 차단',\n      feat4d: 'http/https만 허용하고 내부 주소·자기 자신 루프·퓨니코드·브랜드 사칭 도메인을 검증 단계에서 걸러요.',\n      officialTitle: '공식 단축 링크',\n      officialSub: 'OpenCard 서비스를 한 번에 여는 공식 주소예요.',\n      officialLoading: '불러오는 중…',\n      officialOpen: '열기',\n      officialCopy: '복사',\n      officialEmpty: '등록된 공식 단축 링크가 없어요.',\n      myTitle: '내 단축 링크',\n      mySubAnon: '이 브라우저에서 만든 링크예요. OpenCard One으로 로그인하면 계정에 저장돼 어디서든 관리할 수 있어요.',\n      mySubUser: 'OpenCard One 계정에 저장된 내 단축 링크예요.',\n      myLoginHint: 'OpenCard One으로 로그인',\n      myEmpty: '아직 만든 단축 링크가 없어요. 위에서 첫 링크를 만들어 보세요!',\n      myLoading: '불러오는 중…',\n      myCopy: '복사',\n      myQr: 'QR',\n      myDelete: '삭제',\n      myOpen: '열기',\n      refresh: '새로고침',\n      myConfirmDelete: '이 단축 링크를 삭제할까요? 삭제하면 되돌릴 수 없어요.',\n      myDeleted: '단축 링크를 삭제했어요.',\n      myExpired: '만료됨',\n      myClicks: '클릭',\n      myLast: '최근 접속',\n      myCreated: '생성',\n      myExpires: '만료',\n      myNoExpiry: '만료 없음',\n      myBadgeAnon: '이 브라우저',\n      myBadgeOne: 'OpenCard One',\n      errEmptyUrl: '단축할 URL을 입력해 주세요.',\n      errNetwork: '네트워크 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',\n      errToken: '로그인 세션이 만료됐어요. 다시 로그인해 주세요.',\n      loginSuccess: 'OpenCard One로 로그인했어요.',\n      loginFail: 'OpenCard One 로그인에 실패했어요.',\n      loginState: '로그인 상태가 올바르지 않아요. 다시 시도해 주세요.',\n      loginCancel: 'OpenCard One 로그인을 취소했어요.',\n      logoutDone: '로그아웃했어요.',\n      copied: '복사했어요!',\n      created: '단축 링크가 만들어졌어요!',\n      footerTerms: '이용약관',\n      footerPrivacy: '개인정보처리방침',\n      title: 'OpenCard Go — 긴 주소를 한 줄로, go.opencard.uk',\n      desc: 'OpenCard 공식 단축 URL 서비스. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수 통계와 QR 코드까지 무료로 만들고 관리하세요.',\n      pageNotFound: '페이지를 찾을 수 없어요.',\n      goHome: 'OpenCard Go 홈으로',\n    },\n    en: {\n      brandSub: 'Short URL service',\n      navHome: 'OpenCard Home',\n      navStatus: 'Status',\n      loginOne: 'Sign in with OpenCard One',\n      logout: 'Sign out',\n      heroTitleA: 'Long links, ',\n      heroTitleB: 'one short line',\n      heroSub: \"OpenCard Go is OpenCard's official URL shortener. Turn long URLs into go.opencard.uk/code — with click stats and a QR code included.\",\n      statLinks: 'Links created',\n      statClicks: 'Total redirects',\n      statOfficial: 'Official shortcuts',\n      statActive: 'Active links',\n      urlLabel: 'Long URL',\n      shortenBtn: 'Shorten',\n      slugLabel: 'Custom slug (optional)',\n      expiryLabel: 'Expires',\n      expNone: 'Never',\n      exp1d: '1 day',\n      exp7d: '7 days',\n      exp30d: '30 days',\n      typeLabel: 'Redirect',\n      type302: '302 · Temporary (recommended)',\n      type301: '301 · Permanent',\n      formHint: 'Only http:// and https:// URLs can be shortened. Suspected phishing/malware domains, private network addresses and links back to go.opencard.uk are blocked.',\n      resultReady: 'Your short link is ready',\n      resultCopy: 'Copy',\n      resultOpen: 'Open',\n      resultQr: 'Download QR SVG',\n      resultClicks: 'Clicks',\n      resultLast: 'Last visit',\n      resultNever: 'No visits yet',\n      resultDelete: 'Delete',\n      resultType: 'Redirect',\n      targetLabel: 'Destination',\n      qrCaption: 'Scan to open',\n      resultAnon: \"A manage token was saved in this browser. You can view stats and delete it under 'My links' without signing in. Sign in with OpenCard One to manage it from any device.\",\n      resultOwned: \"Saved to your OpenCard One account. Manage it any time under 'My links'.\",\n      featuresTitle: 'Why OpenCard Go?',\n      feat1t: 'Short, memorable links',\n      feat1d: 'Turn any long URL into go.opencard.uk/code, or pick a custom slug for campaigns.',\n      feat2t: 'Built-in QR codes',\n      feat2d: 'Every short link gets a QR code generated as SVG on the server — no third-party service.',\n      feat3t: 'Click stats & last visit',\n      feat3d: 'Tracks redirect count and last access time, with OpenCard One sign-in to manage your links.',\n      feat4t: 'Phishing & abuse protection',\n      feat4d: 'Only http/https is allowed; private hosts, self-loops, punycode and brand-impersonation domains are filtered out.',\n      officialTitle: 'Official shortcuts',\n      officialSub: 'Official one-tap links to OpenCard services.',\n      officialLoading: 'Loading…',\n      officialOpen: 'Open',\n      officialCopy: 'Copy',\n      officialEmpty: 'No official shortcuts yet.',\n      myTitle: 'My links',\n      mySubAnon: 'Links created in this browser. Sign in with OpenCard One to keep them on your account.',\n      mySubUser: 'Short links saved to your OpenCard One account.',\n      myLoginHint: 'Sign in with OpenCard One',\n      myEmpty: 'No short links yet. Create your first one above!',\n      myLoading: 'Loading…',\n      myCopy: 'Copy',\n      myQr: 'QR',\n      myDelete: 'Delete',\n      myOpen: 'Open',\n      refresh: 'Refresh',\n      myConfirmDelete: 'Delete this short link? This cannot be undone.',\n      myDeleted: 'Short link deleted.',\n      myExpired: 'Expired',\n      myClicks: 'clicks',\n      myLast: 'Last visit',\n      myCreated: 'Created',\n      myExpires: 'Expires',\n      myNoExpiry: 'No expiry',\n      myBadgeAnon: 'This browser',\n      myBadgeOne: 'OpenCard One',\n      errEmptyUrl: 'Enter a URL to shorten.',\n      errNetwork: 'Network error. Please try again.',\n      errToken: 'Your session expired. Please sign in again.',\n      loginSuccess: 'Signed in with OpenCard One.',\n      loginFail: 'OpenCard One sign-in failed.',\n      loginState: 'Sign-in state was invalid. Please try again.',\n      loginCancel: 'OpenCard One sign-in was cancelled.',\n      logoutDone: 'Signed out.',\n      copied: 'Copied!',\n      created: 'Short link created!',\n      footerTerms: 'Terms',\n      footerPrivacy: 'Privacy',\n      title: 'OpenCard Go — Short links by OpenCard',\n      desc: 'Official OpenCard URL shortener. Turn long URLs into go.opencard.uk/code with click stats and QR codes.',\n      pageNotFound: 'Page not found.',\n      goHome: 'Go to OpenCard Go',\n    },\n  };\n\n  function detectLang() {\n    try {\n      var q = new URLSearchParams(location.search).get('lang');\n      if (q === 'ko' || q === 'en') return q;\n      var s = localStorage.getItem(LANG_KEY);\n      if (s === 'ko' || s === 'en') return s;\n    } catch (e) { /* ignore */ }\n    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];\n    return /^ko/i.test(langs[0] || '') ? 'ko' : 'en';\n  }\n\n  var lang = detectLang();\n\n  function t(key, vars) {\n    var dict = I18N[lang] || I18N.ko;\n    var s = dict[key] !== undefined ? dict[key] : (I18N.ko[key] !== undefined ? I18N.ko[key] : key);\n    if (vars) {\n      Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });\n    }\n    return s;\n  }\n\n  function $(id) { return document.getElementById(id); }\n\n  function esc(s) {\n    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {\n      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' })[c];\n    });\n  }\n\n  function pad2(n) { return String(n).padStart(2, '0'); }\n\n  function fmtTime(ms) {\n    if (!ms) return '—';\n    var d = new Date(Number(ms));\n    if (isNaN(d.getTime())) return '—';\n    var y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate(), hh = pad2(d.getHours()), mm = pad2(d.getMinutes());\n    if (lang === 'en') {\n      var mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];\n      return mons[d.getMonth()] + ' ' + da + ', ' + y + ' ' + hh + ':' + mm;\n    }\n    return y + '. ' + mo + '. ' + da + '. ' + hh + ':' + mm;\n  }\n\n  function fmtNum(n) {\n    var v = Number(n) || 0;\n    try { return v.toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US'); } catch (e) { return String(v); }\n  }\n\n  /* ---------- Toast ---------- */\n  var toastTimer = null;\n  function toast(msg, kind) {\n    var el = $('toast');\n    if (!el) return;\n    el.textContent = msg;\n    el.className = 'toast show' + (kind ? ' ' + kind : '');\n    clearTimeout(toastTimer);\n    toastTimer = setTimeout(function () { el.className = 'toast' + (kind ? ' ' + kind : ''); }, 3200);\n  }\n\n  /* ---------- Copy ---------- */\n  function copyText(text) {\n    function fallback() {\n      try {\n        var ta = document.createElement('textarea');\n        ta.value = text;\n        ta.setAttribute('readonly', '');\n        ta.style.position = 'fixed';\n        ta.style.top = '-1000px';\n        document.body.appendChild(ta);\n        ta.select();\n        var ok = document.execCommand('copy');\n        document.body.removeChild(ta);\n        return ok;\n      } catch (e) { return false; }\n    }\n    if (navigator.clipboard && navigator.clipboard.writeText) {\n      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallback(); });\n    }\n    return Promise.resolve(fallback());\n  }\n\n  /* ---------- Session (OpenCard One OAuth 2.0 + PKCE) ---------- */\n  function getSession() {\n    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }\n  }\n  function setSession(s) {\n    try {\n      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));\n      else sessionStorage.removeItem(SESSION_KEY);\n    } catch (e) { /* ignore */ }\n  }\n  function clearSession() {\n    try { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }\n  }\n\n  function randomB64(bytes) {\n    var rnd = crypto.getRandomValues(new Uint8Array(bytes));\n    var bin = '';\n    for (var i = 0; i < rnd.length; i++) bin += String.fromCharCode(rnd[i]);\n    return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');\n  }\n\n  function redirectUri() { return location.origin + '/oauth/callback'; }\n\n  function startOneLogin(returnTo) {\n    if (!window.crypto || !crypto.subtle) {\n      toast(t('loginFail'), 'err');\n      return;\n    }\n    var verifier = randomB64(48);\n    crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (digest) {\n      var bin = '';\n      var arr = new Uint8Array(digest);\n      for (var i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);\n      var challenge = btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');\n      var state = randomB64(18);\n      try {\n        sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier: verifier, state: state, returnTo: returnTo || '/', ts: Date.now() }));\n      } catch (e) { /* ignore */ }\n      var params = new URLSearchParams({\n        response_type: 'code',\n        client_id: ONE_CLIENT_ID,\n        redirect_uri: redirectUri(),\n        scope: ONE_SCOPE,\n        state: state,\n        code_challenge: challenge,\n        code_challenge_method: 'S256',\n      });\n      location.href = ONE_ISSUER + '/oauth/authorize?' + params.toString();\n    }).catch(function () { toast(t('loginFail'), 'err'); });\n  }\n\n  function exchangeToken(form) {\n    return fetch(ONE_ISSUER + '/oauth/token', {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },\n      body: new URLSearchParams(form).toString(),\n    }).then(function (res) {\n      return res.json().catch(function () { return null; }).then(function (data) {\n        if (!res.ok) {\n          var msg = (data && (data.error_description || data.error)) || ('HTTP ' + res.status);\n          var err = new Error(msg);\n          err.status = res.status;\n          throw err;\n        }\n        return data;\n      });\n    });\n  }\n\n  function fetchUserInfo(accessToken) {\n    return fetch(ONE_ISSUER + '/oauth/userinfo', {\n      headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },\n    }).then(function (res) {\n      if (!res.ok) return null;\n      return res.json().catch(function () { return null; });\n    }).catch(function () { return null; });\n  }\n\n  function applyTokens(tokens, user) {\n    var s = {\n      access_token: tokens.access_token,\n      refresh_token: tokens.refresh_token || null,\n      id_token: tokens.id_token || null,\n      scope: tokens.scope || ONE_SCOPE,\n      expires_at: Date.now() + (Number(tokens.expires_in) || 3600) * 1000,\n      user: user || null,\n    };\n    setSession(s);\n    return s;\n  }\n\n  function refreshSession() {\n    var s = getSession();\n    if (!s || !s.refresh_token) return Promise.resolve(null);\n    return exchangeToken({\n      grant_type: 'refresh_token',\n      refresh_token: s.refresh_token,\n      client_id: ONE_CLIENT_ID,\n    }).then(function (tokens) {\n      return applyTokens(tokens, s.user);\n    }).catch(function () {\n      clearSession();\n      return null;\n    });\n  }\n\n  function ensureSession() {\n    var s = getSession();\n    if (!s || !s.access_token) return Promise.resolve(null);\n    var maybeRefresh = (s.expires_at && s.expires_at < Date.now() + 20000 && s.refresh_token) ? refreshSession() : Promise.resolve(s);\n    return maybeRefresh.then(function (cur) {\n      if (!cur) return null;\n      return fetchUserInfo(cur.access_token).then(function (info) {\n        if (!info || !info.sub) {\n          if (cur.refresh_token) {\n            return refreshSession().then(function (ns) {\n              if (!ns) return null;\n              return fetchUserInfo(ns.access_token).then(function (info2) {\n                if (!info2 || !info2.sub) { clearSession(); return null; }\n                ns.user = { sub: info2.sub, email: info2.email || '', name: info2.name || '', picture: info2.picture || '' };\n                setSession(ns);\n                return ns;\n              });\n            });\n          }\n          clearSession();\n          return null;\n        }\n        cur.user = { sub: info.sub, email: info.email || '', name: info.name || '', picture: info.picture || '' };\n        setSession(cur);\n        return cur;\n      });\n    });\n  }\n\n  function oneApi(path, opts) {\n    opts = opts || {};\n    var s = getSession();\n    var headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});\n    if (s && s.access_token) headers['Authorization'] = 'Bearer ' + s.access_token;\n    if (opts.json !== undefined) headers['Content-Type'] = 'application/json';\n    var init = { method: opts.method || 'GET', headers: headers };\n    if (opts.json !== undefined) init.body = JSON.stringify(opts.json);\n    return fetch(path, init).then(function (res) {\n      return res.json().catch(function () { return {}; }).then(function (data) {\n        if (res.status === 401 && s && s.refresh_token && !opts._retried) {\n          return refreshSession().then(function (ns) {\n            if (!ns) return { ok: false, error: 'invalid_token', status: res.status };\n            return oneApi(path, Object.assign({}, opts, { _retried: true }));\n          });\n        }\n        data = data || {};\n        data._status = res.status;\n        return data;\n      });\n    });\n  }\n\n  function handleOAuthCallback() {\n    var q = new URLSearchParams(location.search);\n    var error = q.get('error');\n    var code = q.get('code');\n    var state = q.get('state');\n    var pkce = null;\n    try { pkce = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null'); } catch (e) { pkce = null; }\n    var returnTo = (pkce && pkce.returnTo) || '/';\n    try { history.replaceState({}, '', returnTo); } catch (e) { /* ignore */ }\n    if (error) {\n      sessionStorage.removeItem(PKCE_KEY);\n      toast(error === 'access_denied' ? t('loginCancel') : (t('loginFail') + ' (' + error + ')'), 'err');\n      return Promise.resolve();\n    }\n    if (!code || !pkce || pkce.state !== state) {\n      toast(t('loginState'), 'err');\n      return Promise.resolve();\n    }\n    return exchangeToken({\n      grant_type: 'authorization_code',\n      code: code,\n      redirect_uri: redirectUri(),\n      client_id: ONE_CLIENT_ID,\n      code_verifier: pkce.verifier,\n    }).then(function (tokens) {\n      return fetchUserInfo(tokens.access_token).then(function (info) {\n        var user = info ? { sub: info.sub, email: info.email || '', name: info.name || '', picture: info.picture || '' } : null;\n        applyTokens(tokens, user);\n        try { sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }\n        toast(t('loginSuccess'), 'ok');\n      });\n    }).catch(function (e) {\n      toast(t('loginFail') + (e && e.message ? ' — ' + e.message : ''), 'err');\n    });\n  }\n\n  /* ---------- Local (anonymous) links ---------- */\n  function getLocalLinks() {\n    try {\n      var arr = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');\n      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.code && x.manageToken; }) : [];\n    } catch (e) { return []; }\n  }\n  function setLocalLinks(arr) {\n    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(arr.slice(0, 60))); } catch (e) { /* ignore */ }\n  }\n  function addLocalLink(code, manageToken) {\n    var arr = getLocalLinks().filter(function (x) { return x.code !== code; });\n    arr.unshift({ code: code, manageToken: manageToken, createdAt: Date.now() });\n    setLocalLinks(arr);\n  }\n  function removeLocalLink(code) {\n    setLocalLinks(getLocalLinks().filter(function (x) { return x.code !== code; }));\n  }\n\n  /* ---------- State ---------- */\n  var state = {\n    session: null,\n    official: [],\n    myLinks: [],\n    currentResult: null,\n  };\n\n  /* ---------- Language ---------- */\n  function applyLang() {\n    document.documentElement.lang = lang;\n    document.querySelectorAll('[data-i18n]').forEach(function (el) {\n      var key = el.getAttribute('data-i18n');\n      var dict = I18N[lang] || I18N.ko;\n      if (dict[key] !== undefined) el.textContent = dict[key];\n    });\n    document.querySelectorAll('.lang-switch button').forEach(function (b) {\n      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');\n    });\n    document.title = t('title');\n    var md = document.querySelector('meta[name=\"description\"]');\n    if (md) md.setAttribute('content', t('desc'));\n    var ogt = document.querySelector('meta[property=\"og:title\"]');\n    if (ogt) ogt.setAttribute('content', t('title'));\n    var ogd = document.querySelector('meta[property=\"og:description\"]');\n    if (ogd) ogd.setAttribute('content', t('desc'));\n    renderOfficial();\n    renderMyLinks();\n    updateAuthUI();\n    var fm = $('formMsg');\n    if (fm && fm.classList.contains('ok')) fm.textContent = t('created');\n    if (state.currentResult) renderResultMeta();\n  }\n\n  /* ---------- Auth UI ---------- */\n  function updateAuthUI() {\n    var loginBtn = $('loginBtn');\n    var accountChip = $('accountChip');\n    var logoutBtn = $('logoutBtn');\n    var myLoginBtn = $('myLoginBtn');\n    var mySub = $('mySub');\n    var myWho = $('myWho');\n    var loggedIn = !!(state.session && state.session.user);\n    if (loggedIn) {\n      var u = state.session.user;\n      if (loginBtn) loginBtn.classList.add('hidden');\n      if (accountChip) accountChip.classList.remove('hidden');\n      if (logoutBtn) logoutBtn.classList.remove('hidden');\n      if (myLoginBtn) myLoginBtn.classList.add('hidden');\n      var emailEl = $('accountEmail');\n      if (emailEl) emailEl.textContent = u.email || u.name || 'OpenCard One';\n      var avatar = $('accountAvatar');\n      var initial = $('accountInitial');\n      if (u.picture && avatar) {\n        avatar.src = u.picture;\n        avatar.classList.remove('hidden');\n        if (initial) initial.classList.add('hidden');\n      } else if (initial) {\n        initial.textContent = (u.email || u.name || 'O').slice(0, 1).toUpperCase();\n        initial.classList.remove('hidden');\n        if (avatar) avatar.classList.add('hidden');\n      }\n      if (mySub) mySub.textContent = t('mySubUser');\n      if (myWho) myWho.innerHTML = '<span class=\"account-avatar\">' + esc((u.email || u.name || 'O').slice(0, 1).toUpperCase()) + '</span><span><b>' + esc(u.email || u.name || 'OpenCard One') + '</b> · OpenCard One</span>';\n    } else {\n      if (loginBtn) loginBtn.classList.remove('hidden');\n      if (accountChip) accountChip.classList.add('hidden');\n      if (logoutBtn) logoutBtn.classList.add('hidden');\n      if (myLoginBtn) myLoginBtn.classList.remove('hidden');\n      if (mySub) mySub.textContent = t('mySubAnon');\n      if (myWho) myWho.innerHTML = '';\n    }\n  }\n\n  /* ---------- Stats ---------- */\n  function loadStats() {\n    return fetch('/api/stats').then(function (r) { return r.json(); }).then(function (d) {\n      if (!d || !d.ok || !d.stats) return;\n      var s = d.stats;\n      if ($('statLinks')) $('statLinks').textContent = fmtNum(s.totalLinks);\n      if ($('statClicks')) $('statClicks').textContent = fmtNum(s.totalClicks);\n      if ($('statOfficial')) $('statOfficial').textContent = fmtNum(s.officialLinks);\n      if ($('statActive')) $('statActive').textContent = fmtNum(s.activeLinks);\n    }).catch(function () { /* ignore */ });\n  }\n\n  /* ---------- Official list ---------- */\n  function loadOfficial() {\n    return fetch('/api/official').then(function (r) { return r.json(); }).then(function (d) {\n      if (d && d.ok && Array.isArray(d.links)) {\n        state.official = d.links;\n        renderOfficial();\n      }\n    }).catch(function () { /* ignore */ });\n  }\n\n  function renderOfficial() {\n    var box = $('officialList');\n    if (!box) return;\n    var list = state.official || [];\n    if (!list.length) {\n      box.innerHTML = '<div class=\"card empty-line\" style=\"grid-column:1/-1\">' + esc(t('officialEmpty')) + '</div>';\n      return;\n    }\n    var html = '';\n    list.forEach(function (l) {\n      var title = lang === 'en' ? (l.titleEn || l.title || l.code) : (l.title || l.titleEn || l.code);\n      var desc = lang === 'en' ? (l.descriptionEn || l.description || '') : (l.description || l.descriptionEn || '');\n      html += '<div class=\"official-card\" data-code=\"' + esc(l.code) + '\">' +\n        '<div class=\"official-code\"><span>go.opencard.uk/' + esc(l.code) + '</span>' +\n        '<button type=\"button\" class=\"official-copy\" data-copy-official=\"' + esc(l.code) + '\" aria-label=\"' + esc(t('officialCopy')) + '\">' + esc(t('officialCopy')) + '</button></div>' +\n        '<a class=\"official-title\" href=\"/' + esc(l.code) + '\" target=\"_blank\" rel=\"noopener\">' + esc(title) + '</a>' +\n        '<div class=\"official-desc\">' + esc(desc) + '</div>' +\n        '<div class=\"official-foot\"><span>' + fmtNum(l.clicks) + ' ' + esc(t('myClicks')) + '</span>' +\n        '<a href=\"/' + esc(l.code) + '\" target=\"_blank\" rel=\"noopener\">' + esc(t('officialOpen')) + ' ↗</a></div>' +\n        '</div>';\n    });\n    box.innerHTML = html;\n    box.querySelectorAll('[data-copy-official]').forEach(function (btn) {\n      btn.addEventListener('click', function () {\n        var code = btn.getAttribute('data-copy-official');\n        copyText(location.origin + '/' + code).then(function (ok) {\n          toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err');\n        });\n      });\n    });\n  }\n\n  /* ---------- My links ---------- */\n  function loadMyLinks() {\n    var listEl = $('myLinksList');\n    if (listEl) listEl.innerHTML = '<div class=\"empty-line\">' + esc(t('myLoading')) + '</div>';\n    if (state.session && state.session.user) {\n      return oneApi('/api/links').then(function (d) {\n        if (d && d.ok) {\n          state.myLinks = d.links || [];\n          renderMyLinks();\n        } else if (d && d.error === 'invalid_token') {\n          clearSession();\n          state.session = null;\n          state.myLinks = [];\n          updateAuthUI();\n          renderMyLinks();\n        } else {\n          state.myLinks = [];\n          renderMyLinks();\n        }\n      }).catch(function () {\n        if (listEl) listEl.innerHTML = '<div class=\"empty-line\">' + esc(t('errNetwork')) + '</div>';\n      });\n    }\n    var local = getLocalLinks();\n    if (!local.length) {\n      state.myLinks = [];\n      renderMyLinks();\n      return Promise.resolve();\n    }\n    return Promise.all(local.slice(0, 20).map(function (entry) {\n      return fetch('/api/link/' + encodeURIComponent(entry.code), { headers: { 'X-Manage-Token': entry.manageToken } })\n        .then(function (r) { return r.json().then(function (d) { return { entry: entry, status: r.status, data: d }; }).catch(function () { return { entry: entry, status: r.status, data: null }; }); })\n        .catch(function () { return { entry: entry, status: 0, data: null }; });\n    })).then(function (results) {\n      var kept = [];\n      var out = [];\n      results.forEach(function (res) {\n        if (res.status === 404) { removeLocalLink(res.entry.code); return; }\n        kept.push(res.entry);\n        if (res.data && res.data.ok && res.data.link) {\n          out.push({ link: res.data.link, manageToken: res.entry.manageToken, anonymous: true });\n        }\n      });\n      state.myLinks = out;\n      renderMyLinks();\n    });\n  }\n\n  function renderMyLinks() {\n    var box = $('myLinksList');\n    if (!box) return;\n    var items = state.myLinks || [];\n    if (!items.length) {\n      box.innerHTML = '<div class=\"empty-line\">' + esc(t('myEmpty')) + '</div>';\n      return;\n    }\n    var loggedIn = !!(state.session && state.session.user);\n    var html = '';\n    items.forEach(function (it) {\n      var l = it.link || it;\n      var isAnon = !loggedIn && it.anonymous !== false;\n      var expired = !!(l.expiresAt && l.expiresAt <= Date.now());\n      var expiryChip = expired\n        ? '<span class=\"chip bad\">' + esc(t('myExpired')) + '</span>'\n        : '<span class=\"chip\">' + esc(t('myExpires')) + ': ' + esc(l.expiresAt ? fmtTime(l.expiresAt) : t('myNoExpiry')) + '</span>';\n      html += '<div class=\"mylink-row\" data-code=\"' + esc(l.code) + '\">' +\n        '<div class=\"mylink-main\">' +\n          '<div class=\"mylink-code\"><a href=\"/' + esc(l.code) + '\" target=\"_blank\" rel=\"noopener\">' + esc(l.shortUrl.replace(/^https?:\\/\\//, '')) + '</a>' +\n            '<span class=\"chip\">' + esc(isAnon ? t('myBadgeAnon') : t('myBadgeOne')) + '</span></div>' +\n          '<div class=\"mylink-target\" title=\"' + esc(l.target) + '\">' + esc(l.target) + '</div>' +\n        '</div>' +\n        '<div class=\"mylink-stats\">' +\n          '<span><b>' + fmtNum(l.clicks) + '</b> ' + esc(t('myClicks')) + '</span>' +\n          '<span>' + esc(t('myLast')) + ': <b>' + esc(l.lastClickAt ? fmtTime(l.lastClickAt) : t('resultNever')) + '</b></span>' +\n          expiryChip +\n        '</div>' +\n        '<div class=\"mylink-actions\">' +\n          '<button type=\"button\" class=\"mini-btn\" data-copy-link=\"' + esc(l.shortUrl) + '\">' + esc(t('myCopy')) + '</button>' +\n          '<a class=\"mini-btn\" href=\"/qr/' + esc(l.code) + '\" target=\"_blank\" rel=\"noopener\">' + esc(t('myQr')) + '</a>' +\n          '<button type=\"button\" class=\"mini-btn danger\" data-delete-code=\"' + esc(l.code) + '\">' + esc(t('myDelete')) + '</button>' +\n        '</div>' +\n      '</div>';\n    });\n    box.innerHTML = html;\n    box.querySelectorAll('[data-copy-link]').forEach(function (btn) {\n      btn.addEventListener('click', function () {\n        copyText(btn.getAttribute('data-copy-link')).then(function (ok) { toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err'); });\n      });\n    });\n    box.querySelectorAll('[data-delete-code]').forEach(function (btn) {\n      btn.addEventListener('click', function () {\n        var code = btn.getAttribute('data-delete-code');\n        deleteLinkByCode(code);\n      });\n    });\n  }\n\n  function deleteLinkByCode(code) {\n    if (!window.confirm(t('myConfirmDelete'))) return;\n    var loggedIn = !!(state.session && state.session.user);\n    var local = getLocalLinks().find(function (x) { return x.code === code; });\n    var headers = {};\n    if (loggedIn) headers = {}; // oneApi adds bearer\n    else if (local) headers['X-Manage-Token'] = local.manageToken;\n    var p = loggedIn\n      ? oneApi('/api/link/' + encodeURIComponent(code), { method: 'DELETE' })\n      : fetch('/api/link/' + encodeURIComponent(code), { method: 'DELETE', headers: headers }).then(function (r) { return r.json().catch(function () { return {}; }); });\n    p.then(function (d) {\n      if (d && d.ok) {\n        removeLocalLink(code);\n        if (state.currentResult && (state.currentResult.code || (state.currentResult.link && state.currentResult.link.code)) === code) {\n          state.currentResult = null;\n          var rc = $('resultCard');\n          if (rc) rc.classList.add('hidden');\n        }\n        toast(t('myDeleted'), 'ok');\n        loadStats();\n        loadMyLinks();\n      } else if (d && d.error === 'invalid_token') {\n        toast(t('errToken'), 'err');\n        clearSession();\n        state.session = null;\n        updateAuthUI();\n      } else {\n        toast((d && (lang === 'en' ? d.messageEn : d.message)) || t('errNetwork'), 'err');\n      }\n    }).catch(function () { toast(t('errNetwork'), 'err'); });\n  }\n\n  /* ---------- Shorten form ---------- */\n  function showFormMsg(msg, kind) {\n    var el = $('formMsg');\n    if (!el) return;\n    el.textContent = msg || '';\n    el.className = 'form-msg' + (kind ? ' ' + kind : '');\n  }\n\n  function renderResultMeta() {\n    var r = state.currentResult;\n    if (!r) return;\n    var l = r.link;\n    if ($('resultTypeChip')) $('resultTypeChip').textContent = t('resultType') + ': ' + l.redirectType;\n    if ($('resultExpiryChip')) {\n      $('resultExpiryChip').textContent = l.expiresAt ? (t('myExpires') + ': ' + fmtTime(l.expiresAt)) : t('myNoExpiry');\n      $('resultExpiryChip').className = 'chip' + (l.expiresAt && l.expiresAt <= Date.now() ? ' bad' : '');\n    }\n    if ($('resultCreatedChip')) $('resultCreatedChip').textContent = t('myCreated') + ': ' + fmtTime(l.createdAt);\n    if ($('resultClicks')) $('resultClicks').textContent = fmtNum(l.clicks);\n    if ($('resultLast')) $('resultLast').textContent = l.lastClickAt ? fmtTime(l.lastClickAt) : t('resultNever');\n    if ($('resultNote')) $('resultNote').textContent = r.anonymous ? t('resultAnon') : t('resultOwned');\n  }\n\n  function showResult(result) {\n    state.currentResult = result;\n    var l = result.link;\n    var card = $('resultCard');\n    if (!card) return;\n    card.classList.remove('hidden');\n    $('resultShort').innerHTML = '<a href=\"' + esc(l.shortUrl) + '\" target=\"_blank\" rel=\"noopener\">' + esc(l.shortUrl.replace(/^https?:\\/\\//, '')) + '</a>';\n    $('resultTarget').textContent = l.target;\n    $('resultOpenBtn').href = l.shortUrl;\n    $('resultQr').src = '/qr/' + encodeURIComponent(l.code) + '?t=' + Date.now();\n    $('qrDownloadBtn').href = '/qr/' + encodeURIComponent(l.code) + '/download';\n    renderResultMeta();\n    try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }\n  }\n\n  function handleShorten(e) {\n    if (e && e.preventDefault) e.preventDefault();\n    var urlInput = $('urlInput');\n    var rawUrl = urlInput ? urlInput.value.trim() : '';\n    if (!rawUrl) {\n      showFormMsg(t('errEmptyUrl'), 'err');\n      if (urlInput) urlInput.focus();\n      return;\n    }\n    showFormMsg('', '');\n    var btn = $('shortenBtn');\n    if (btn) { btn.disabled = true; btn.classList.add('loading'); }\n    var payload = {\n      url: rawUrl,\n      slug: ($('slugInput') && $('slugInput').value.trim()) || undefined,\n      expiresIn: ($('expirySelect') && $('expirySelect').value) || 'none',\n      redirectType: Number(($('typeSelect') && $('typeSelect').value) || 302),\n    };\n    var headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };\n    var s = getSession();\n    if (s && s.access_token) headers['Authorization'] = 'Bearer ' + s.access_token;\n    fetch('/api/shorten', { method: 'POST', headers: headers, body: JSON.stringify(payload) })\n      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { status: res.status, data: d }; }); })\n      .then(function (r) {\n        var d = r.data || {};\n        if (r.status === 201 && d.ok) {\n          if (d.anonymous) addLocalLink(d.link.code, d.manageToken);\n          showResult({ link: d.link, manageToken: d.manageToken, anonymous: !!d.anonymous });\n          showFormMsg(t('created'), 'ok');\n          toast(t('created'), 'ok');\n          if ($('urlInput')) $('urlInput').value = '';\n          if ($('slugInput')) $('slugInput').value = '';\n          loadStats();\n          loadMyLinks();\n        } else if (r.status === 401 && d.error === 'invalid_token') {\n          clearSession();\n          state.session = null;\n          updateAuthUI();\n          showFormMsg(t('errToken'), 'err');\n        } else {\n          var msg = lang === 'en' ? (d.messageEn || d.message) : (d.message || d.messageEn);\n          showFormMsg(msg || t('errNetwork'), 'err');\n        }\n      })\n      .catch(function () { showFormMsg(t('errNetwork'), 'err'); })\n      .then(function () {\n        if (btn) { btn.disabled = false; btn.classList.remove('loading'); }\n      });\n  }\n\n  /* ---------- Boot ---------- */\n  function init() {\n    document.querySelectorAll('.lang-switch button').forEach(function (b) {\n      b.addEventListener('click', function () {\n        var nl = b.getAttribute('data-lang');\n        if (nl === lang) return;\n        lang = nl;\n        try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }\n        applyLang();\n      });\n    });\n\n    var loginHandler = function () { startOneLogin('/'); };\n    if ($('loginBtn')) $('loginBtn').addEventListener('click', loginHandler);\n    if ($('myLoginBtn')) $('myLoginBtn').addEventListener('click', loginHandler);\n    if ($('logoutBtn')) {\n      $('logoutBtn').addEventListener('click', function () {\n        clearSession();\n        state.session = null;\n        state.myLinks = [];\n        updateAuthUI();\n        renderMyLinks();\n        toast(t('logoutDone'), 'ok');\n      });\n    }\n    if ($('myRefreshBtn')) {\n      $('myRefreshBtn').addEventListener('click', function () { loadStats(); loadMyLinks(); });\n    }\n    if ($('shortenForm')) $('shortenForm').addEventListener('submit', handleShorten);\n    if ($('copyShortBtn')) {\n      $('copyShortBtn').addEventListener('click', function () {\n        if (!state.currentResult) return;\n        copyText(state.currentResult.link.shortUrl).then(function (ok) { toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err'); });\n      });\n    }\n    if ($('resultDeleteBtn')) {\n      $('resultDeleteBtn').addEventListener('click', function () {\n        if (state.currentResult) deleteLinkByCode(state.currentResult.code || state.currentResult.link.code);\n      });\n    }\n\n    applyLang();\n\n    var start = Promise.resolve();\n    if (location.pathname === '/oauth/callback') {\n      start = handleOAuthCallback();\n    }\n    start.then(function () {\n      return ensureSession();\n    }).then(function (sess) {\n      state.session = sess;\n      updateAuthUI();\n      loadStats();\n      loadOfficial();\n      loadMyLinks();\n    });\n  }\n\n  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);\n  else init();\n})();\n", "/favicon.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\">\n  <defs>\n    <linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0\" stop-color=\"#2f5bff\"/>\n      <stop offset=\"1\" stop-color=\"#7c5cff\"/>\n    </linearGradient>\n  </defs>\n  <rect width=\"64\" height=\"64\" rx=\"16\" fill=\"url(#g)\"/>\n  <g fill=\"none\" stroke=\"#fff\" stroke-width=\"4.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n    <path d=\"M27 37a11 11 0 0 0 15.6 0l6.2-6.2A11 11 0 0 0 33.2 15.2l-3.6 3.6\"/>\n    <path d=\"M37 27a11 11 0 0 0-15.6 0l-6.2 6.2a11 11 0 0 0 15.6 15.6l3.6-3.6\"/>\n  </g>\n</svg>\n", "/index.html": "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>OpenCard Go — 긴 주소를 한 줄로, go.opencard.uk</title>\n<meta name=\"description\" content=\"OpenCard 공식 단축 URL 서비스. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수 통계와 QR 코드까지 무료로 만들고 관리하세요.\">\n<meta name=\"keywords\" content=\"OpenCard Go, go.opencard.uk, URL 단축, 짧은 링크, 단축 URL, QR 코드, OpenCard\">\n<meta name=\"theme-color\" content=\"#060a13\">\n<meta name=\"robots\" content=\"index, follow\">\n<link rel=\"canonical\" href=\"https://go.opencard.uk/\">\n<link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/\">\n<link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/?lang=en\">\n<link rel=\"alternate\" hreflang=\"x-default\" href=\"https://go.opencard.uk/\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"OpenCard Go\">\n<meta property=\"og:title\" content=\"OpenCard Go — 긴 주소를 한 줄로, go.opencard.uk\">\n<meta property=\"og:description\" content=\"긴 URL을 go.opencard.uk/코드로 줄이고 클릭 통계·QR 코드를 한 번에. OpenCard 공식 단축 URL 서비스.\">\n<meta property=\"og:url\" content=\"https://go.opencard.uk/\">\n<meta property=\"og:locale\" content=\"ko_KR\">\n<meta property=\"og:locale:alternate\" content=\"en_US\">\n<meta name=\"twitter:card\" content=\"summary\">\n<meta name=\"twitter:title\" content=\"OpenCard Go — go.opencard.uk\">\n<meta name=\"twitter:description\" content=\"OpenCard 공식 단축 URL 서비스 — 짧은 링크, QR 코드, 클릭 통계\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/styles.css\">\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"WebApplication\",\n  \"name\": \"OpenCard Go\",\n  \"alternateName\": \"오픈카드 고\",\n  \"url\": \"https://go.opencard.uk/\",\n  \"applicationCategory\": \"UtilitiesApplication\",\n  \"operatingSystem\": \"Any\",\n  \"inLanguage\": [\"ko\", \"en\"],\n  \"description\": \"OpenCard 공식 URL 단축 서비스 — 짧은 링크, 커스텀 슬러그, 만료 기간, QR 코드, 클릭 통계와 OpenCard One 로그인 관리\",\n  \"offers\": { \"@type\": \"Offer\", \"price\": \"0\", \"priceCurrency\": \"USD\" },\n  \"publisher\": { \"@type\": \"Organization\", \"name\": \"OpenCard\", \"url\": \"https://www.opencard.uk/\" }\n}\n</script>\n</head>\n<body>\n<header class=\"topbar\">\n  <div class=\"wrap topbar-inner\">\n    <a class=\"brand\" href=\"/\" aria-label=\"OpenCard Go\">\n      <span class=\"brand-mark\" aria-hidden=\"true\">\n        <svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <span class=\"brand-text\">\n        <strong>OpenCard Go</strong>\n        <span class=\"brand-sub\" data-i18n=\"brandSub\">짧은 링크 서비스</span>\n      </span>\n    </a>\n    <nav class=\"topnav\" aria-label=\"Main\">\n      <a class=\"topnav-link opt\" href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\" data-i18n=\"navHome\">OpenCard 홈</a>\n      <a class=\"topnav-link opt\" href=\"https://status.opencard.uk\" target=\"_blank\" rel=\"noopener\" data-i18n=\"navStatus\">상태</a>\n      <div class=\"auth-area\">\n        <button type=\"button\" class=\"btn sm onone hidden\" id=\"loginBtn\">\n          <svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/></svg>\n          <span data-i18n=\"loginOne\">OpenCard One로 로그인</span>\n        </button>\n        <span class=\"account-chip hidden\" id=\"accountChip\">\n          <img id=\"accountAvatar\" alt=\"\" class=\"hidden\">\n          <span class=\"account-avatar\" id=\"accountInitial\">O</span>\n          <span class=\"acc-email\" id=\"accountEmail\"></span>\n        </span>\n        <button type=\"button\" class=\"mini-btn hidden\" id=\"logoutBtn\" data-i18n=\"logout\">로그아웃</button>\n      </div>\n      <div class=\"lang-switch\" role=\"group\" aria-label=\"Language / 언어\">\n        <button type=\"button\" data-lang=\"ko\" aria-pressed=\"true\">KO</button>\n        <button type=\"button\" data-lang=\"en\" aria-pressed=\"false\">EN</button>\n      </div>\n    </nav>\n  </div>\n</header>\n\n<main class=\"wrap\" id=\"main\">\n  <section class=\"card hero\" aria-labelledby=\"heroTitle\">\n    <div class=\"hero-main\">\n      <span class=\"hero-mark\" aria-hidden=\"true\">\n        <svg width=\"28\" height=\"28\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <div class=\"hero-copy\">\n        <h1 id=\"heroTitle\"><span data-i18n=\"heroTitleA\">긴 주소를 </span><span class=\"accent\" data-i18n=\"heroTitleB\">짧은 한 줄로</span></h1>\n        <p class=\"hero-sub\" data-i18n=\"heroSub\">OpenCard Go는 OpenCard의 공식 단축 URL 서비스예요. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수와 QR 코드까지 한 번에 챙겨요.</p>\n      </div>\n    </div>\n    <div class=\"hero-stats\">\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"statLinks\">만들어진 링크</span><strong id=\"statLinks\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"statClicks\">누적 리다이렉트</span><strong id=\"statClicks\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"statOfficial\">공식 단축 링크</span><strong id=\"statOfficial\">—</strong></div>\n      <div class=\"stat\"><span class=\"stat-label\" data-i18n=\"statActive\">활성 링크</span><strong id=\"statActive\">—</strong></div>\n    </div>\n  </section>\n\n  <section class=\"section\" id=\"shortenSection\">\n    <div class=\"card shorten-card\">\n      <form class=\"shorten-form\" id=\"shortenForm\" novalidate>\n        <div class=\"field-label\">\n          <label for=\"urlInput\" data-i18n=\"urlLabel\">긴 주소 (URL)</label>\n        </div>\n        <div class=\"url-row\">\n          <div class=\"url-input-wrap\">\n            <svg width=\"17\" height=\"17\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n            <input type=\"url\" id=\"urlInput\" name=\"url\" inputmode=\"url\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" placeholder=\"https://example.com/very/long/path?ref=opencard\" aria-label=\"URL\">\n          </div>\n          <button type=\"submit\" class=\"btn primary shorten-submit\" id=\"shortenBtn\">\n            <span class=\"spinner\" aria-hidden=\"true\"></span>\n            <span data-i18n=\"shortenBtn\">짧게 만들기</span>\n          </button>\n        </div>\n        <div class=\"opts-grid\">\n          <div class=\"field slug-field\">\n            <label for=\"slugInput\" data-i18n=\"slugLabel\">커스텀 슬러그 (선택)</label>\n            <div class=\"slug-wrap\">\n              <span class=\"prefix\">go.opencard.uk/</span>\n              <input type=\"text\" id=\"slugInput\" name=\"slug\" maxlength=\"32\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" placeholder=\"my-link\">\n            </div>\n          </div>\n          <div class=\"field\">\n            <label for=\"expirySelect\" data-i18n=\"expiryLabel\">만료 기간</label>\n            <select id=\"expirySelect\" name=\"expiresIn\">\n              <option value=\"none\" data-i18n=\"expNone\">만료 없음</option>\n              <option value=\"1d\" data-i18n=\"exp1d\">1일</option>\n              <option value=\"7d\" data-i18n=\"exp7d\">7일</option>\n              <option value=\"30d\" data-i18n=\"exp30d\">30일</option>\n            </select>\n          </div>\n          <div class=\"field\">\n            <label for=\"typeSelect\" data-i18n=\"typeLabel\">리다이렉트</label>\n            <select id=\"typeSelect\" name=\"redirectType\">\n              <option value=\"302\" data-i18n=\"type302\">302 · 임시 이동 (통계 권장)</option>\n              <option value=\"301\" data-i18n=\"type301\">301 · 영구 이동</option>\n            </select>\n          </div>\n        </div>\n        <p class=\"hint-line\" data-i18n=\"formHint\">http://, https:// 주소만 단축할 수 있어요. 피싱·악성 의심 도메인, 내부 네트워크 주소, go.opencard.uk로 돌아오는 주소는 차단돼요.</p>\n        <p class=\"form-msg\" id=\"formMsg\" role=\"status\" aria-live=\"polite\"></p>\n      </form>\n\n      <div class=\"card result-card hidden\" id=\"resultCard\" aria-live=\"polite\">\n        <div class=\"result-grid\">\n          <div class=\"result-main\">\n            <span class=\"result-badge\" data-i18n=\"resultReady\">단축 링크가 만들어졌어요</span>\n            <div class=\"short-link-row\">\n              <span class=\"short-url\" id=\"resultShort\"></span>\n              <button type=\"button\" class=\"mini-btn\" id=\"copyShortBtn\" data-i18n=\"resultCopy\">복사</button>\n              <a class=\"mini-btn\" id=\"resultOpenBtn\" target=\"_blank\" rel=\"noopener\" data-i18n=\"resultOpen\">열기</a>\n            </div>\n            <div class=\"result-target\"><b data-i18n=\"targetLabel\">연결된 주소</b>: <span id=\"resultTarget\"></span></div>\n            <div class=\"result-meta\">\n              <span class=\"chip\" id=\"resultTypeChip\"></span>\n              <span class=\"chip\" id=\"resultExpiryChip\"></span>\n              <span class=\"chip\" id=\"resultCreatedChip\"></span>\n            </div>\n            <div class=\"result-stats\">\n              <div class=\"result-stat\"><span data-i18n=\"resultClicks\">클릭 수</span><strong id=\"resultClicks\">0</strong></div>\n              <div class=\"result-stat\"><span data-i18n=\"resultLast\">최근 접속</span><strong id=\"resultLast\">—</strong></div>\n            </div>\n            <div class=\"result-actions\">\n              <a class=\"btn sm\" id=\"qrDownloadBtn\" download data-i18n=\"resultQr\">QR 코드 SVG 다운로드</a>\n              <button type=\"button\" class=\"btn sm\" id=\"resultDeleteBtn\" data-i18n=\"resultDelete\">삭제</button>\n            </div>\n            <p class=\"result-anon-note\" id=\"resultNote\"></p>\n          </div>\n          <div class=\"qr-col\">\n            <div class=\"qr-box\"><img id=\"resultQr\" alt=\"QR code\" width=\"150\" height=\"150\"></div>\n            <div class=\"qr-caption\" data-i18n=\"qrCaption\">스캔하면 열려요</div>\n          </div>\n        </div>\n      </div>\n    </div>\n  </section>\n\n  <section class=\"section\" id=\"featuresSection\" aria-labelledby=\"featuresTitle\">\n    <div class=\"section-head\"><h2 id=\"featuresTitle\" data-i18n=\"featuresTitle\">왜 OpenCard Go?</h2></div>\n    <div class=\"features-grid\">\n      <div class=\"feature-card\">\n        <span class=\"feature-icon\" aria-hidden=\"true\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg></span>\n        <h3 data-i18n=\"feat1t\">짧고 기억하기 쉬운 주소</h3>\n        <p data-i18n=\"feat1d\">긴 URL을 go.opencard.uk/코드로 줄여요. 커스텀 슬러그로 브랜드·이벤트 주소도 만들 수 있어요.</p>\n      </div>\n      <div class=\"feature-card\">\n        <span class=\"feature-icon\" aria-hidden=\"true\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><path d=\"M14 14h3v3h-3zM19 19h2v2h-2zM17 14h1M14 19h1\"/></svg></span>\n        <h3 data-i18n=\"feat2t\">외부 의존 없는 QR 코드</h3>\n        <p data-i18n=\"feat2d\">모든 단축 링크의 QR 코드를 서버에서 SVG로 바로 만들어 다운로드할 수 있어요.</p>\n      </div>\n      <div class=\"feature-card\">\n        <span class=\"feature-icon\" aria-hidden=\"true\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 3v18h18\"/><path d=\"M7 15l4-5 3 3 5-7\"/></svg></span>\n        <h3 data-i18n=\"feat3t\">클릭 수·최근 접속 통계</h3>\n        <p data-i18n=\"feat3d\">리다이렉트 횟수와 최근 접속 시각을 기록하고, OpenCard One으로 로그인해 내 링크를 관리해요.</p>\n      </div>\n      <div class=\"feature-card\">\n        <span class=\"feature-icon\" aria-hidden=\"true\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z\"/><path d=\"M9 12l2 2 4-4\"/></svg></span>\n        <h3 data-i18n=\"feat4t\">피싱·악성 링크 차단</h3>\n        <p data-i18n=\"feat4d\">http/https만 허용하고 내부 주소·자기 자신 루프·퓨니코드·브랜드 사칭 도메인을 검증 단계에서 걸러요.</p>\n      </div>\n    </div>\n  </section>\n\n  <section class=\"section\" id=\"officialSection\" aria-labelledby=\"officialTitle\">\n    <div class=\"section-head\">\n      <h2 id=\"officialTitle\" data-i18n=\"officialTitle\">공식 단축 링크</h2>\n      <span class=\"sub\" data-i18n=\"officialSub\">OpenCard 서비스를 한 번에 여는 공식 주소예요.</span>\n    </div>\n    <div class=\"official-grid\" id=\"officialList\">\n      <div class=\"card empty-line\" style=\"grid-column:1/-1\" data-i18n=\"officialLoading\">불러오는 중…</div>\n    </div>\n  </section>\n\n  <section class=\"section\" id=\"mySection\" aria-labelledby=\"myTitle\">\n    <div class=\"section-head\">\n      <h2 id=\"myTitle\" data-i18n=\"myTitle\">내 단축 링크</h2>\n      <span class=\"sub\" id=\"mySub\" data-i18n=\"mySubAnon\">이 브라우저에서 만든 링크예요. OpenCard One으로 로그인하면 계정에 저장돼 어디서든 관리할 수 있어요.</span>\n    </div>\n    <div class=\"card mylinks-card\">\n      <div class=\"mylinks-head\">\n        <span class=\"who\" id=\"myWho\"></span>\n        <span class=\"spacer\"></span>\n        <button type=\"button\" class=\"btn sm onone\" id=\"myLoginBtn\">\n          <svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/></svg>\n          <span data-i18n=\"myLoginHint\">OpenCard One으로 로그인</span>\n        </button>\n        <button type=\"button\" class=\"btn sm\" id=\"myRefreshBtn\">\n          <span data-i18n=\"refresh\">새로고침</span>\n        </button>\n      </div>\n      <div id=\"myLinksList\">\n        <div class=\"empty-line\" data-i18n=\"myLoading\">불러오는 중…</div>\n      </div>\n    </div>\n  </section>\n</main>\n\n<footer>\n  <div class=\"wrap footer-inner\">\n    <nav class=\"footer-links\" aria-label=\"Footer\">\n      <a href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\">www.opencard.uk</a>\n      <a href=\"https://account.opencard.uk\" target=\"_blank\" rel=\"noopener\">OpenCard One</a>\n      <a href=\"https://cloud.opencard.uk\" target=\"_blank\" rel=\"noopener\">OpenCard Cloud</a>\n      <a href=\"https://status.opencard.uk\" target=\"_blank\" rel=\"noopener\">Status</a>\n      <a href=\"https://support.opencard.uk\" target=\"_blank\" rel=\"noopener\">Support</a>\n      <a href=\"https://developers.opencard.uk\" target=\"_blank\" rel=\"noopener\">Developers</a>\n      <a href=\"/terms\" data-i18n=\"footerTerms\">이용약관</a>\n      <a href=\"/privacy\" data-i18n=\"footerPrivacy\">개인정보처리방침</a>\n      <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>\n    </nav>\n    <span class=\"footer-copy\">© 2026 OpenCard · go.opencard.uk</span>\n  </div>\n</footer>\n\n<div class=\"toast\" id=\"toast\" role=\"status\" aria-live=\"polite\"></div>\n<script src=\"/app.js\"></script>\n<script src=\"/maint.js\" defer></script>\n</body>\n</html>\n", "/legal.js": "/* OpenCard Go legal pages — language detection + KO/EN toggle */\n(function () {\n  'use strict';\n  var LANG_KEY = 'oc_go_lang';\n  var LABELS = {\n    ko: { brandSub: '짧은 링크 서비스', navHome: 'OpenCard 홈', back: '← OpenCard Go로 돌아가기' },\n    en: { brandSub: 'Short URL service', navHome: 'OpenCard Home', back: '← Back to OpenCard Go' },\n  };\n\n  function detectLang() {\n    try {\n      var q = new URLSearchParams(location.search).get('lang');\n      if (q === 'ko' || q === 'en') return q;\n      var s = localStorage.getItem(LANG_KEY);\n      if (s === 'ko' || s === 'en') return s;\n    } catch (e) { /* ignore */ }\n    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];\n    return /^ko/i.test(langs[0] || '') ? 'ko' : 'en';\n  }\n\n  var lang = detectLang();\n\n  function apply() {\n    document.documentElement.lang = lang;\n    document.querySelectorAll('[data-lang-block]').forEach(function (el) {\n      el.classList.toggle('hidden', el.getAttribute('data-lang-block') !== lang);\n    });\n    document.querySelectorAll('.lang-switch button').forEach(function (b) {\n      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');\n    });\n    var title = document.body.getAttribute('data-title-' + lang);\n    if (title) document.title = title;\n    document.querySelectorAll('[data-lang-label]').forEach(function (el) {\n      var key = el.getAttribute('data-lang-label');\n      if (LABELS[lang] && LABELS[lang][key]) el.textContent = LABELS[lang][key];\n    });\n  }\n\n  document.querySelectorAll('.lang-switch button').forEach(function (b) {\n    b.addEventListener('click', function () {\n      var nl = b.getAttribute('data-lang');\n      if (nl === lang) return;\n      lang = nl;\n      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }\n      apply();\n    });\n  });\n\n  apply();\n})();\n", "/maint.js": "/* OpenCard maintenance mode overlay — shared client script\n * Service id: go\n * - Checks https://koreabrawl.duckdns.org/api/public/maintenance once on load and\n *   periodically afterwards (15s while shown, 60s while hidden).\n * - Fail-open: any timeout/error/parse failure leaves the normal page untouched.\n * - /admin paths are always exempt (admin console must stay usable).\n */\n(function () {\n  'use strict';\n  try {\n    if (window.__ocMaintModeLoaded) return;\n    window.__ocMaintModeLoaded = true;\n\n    var SERVICE_ID = 'go';\n    var API_URL = 'https://koreabrawl.duckdns.org/api/public/maintenance';\n    var OVERLAY_ID = 'oc-maintenance-overlay';\n    var STYLE_ID = 'oc-maintenance-style';\n    var DEF_TITLE = { ko: '서비스 점검 중입니다', en: 'Service Under Maintenance' };\n    var DEF_MESSAGE = {\n      ko: '보다 안정적인 서비스를 위해 점검을 진행하고 있습니다. 잠시 후 다시 시도해 주세요.',\n      en: 'We are performing maintenance to improve our service. Please try again shortly.'\n    };\n    var LABEL = {\n      retry: { ko: '다시 확인', en: 'Check again' },\n      status: { ko: '서비스 상태 확인', en: 'Service status' }\n    };\n\n    var path = '/';\n    try { path = location.pathname || '/'; } catch (e) { path = '/'; }\n    if (path === '/admin' || path === '/admin.html' || path.indexOf('/admin/') === 0) return;\n\n    var current = null;\n    var lang = null;\n    var host = null;\n    var els = null;\n    var prevOverflow = null;\n    var lastFetch = 0;\n    var timer = null;\n    var inflight = false;\n\n    function autoLang() {\n      try {\n        var l = (document.documentElement.lang || '').toLowerCase();\n        if (!l) {\n          var n = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';\n          l = String(n).toLowerCase();\n        }\n        return l.indexOf('ko') === 0 ? 'ko' : 'en';\n      } catch (e) { return 'ko'; }\n    }\n    function curLang() { return lang || autoLang(); }\n\n    function pickText(v, fb) {\n      var o = { ko: fb.ko, en: fb.en };\n      if (v && typeof v === 'object') {\n        if (typeof v.ko === 'string' && v.ko) o.ko = v.ko;\n        if (typeof v.en === 'string' && v.en) o.en = v.en;\n      }\n      return o;\n    }\n\n    function activeFor(d) {\n      if (!d || d.ok !== true) return null;\n      var svcs = d.services && typeof d.services === 'object' ? d.services : null;\n      var st = svcs ? svcs[SERVICE_ID] : null;\n      var on = (st && typeof st.enabled === 'boolean') ? st.enabled : d.globalEnabled === true;\n      if (!on) return null;\n      var title = pickText(st && st.title, pickText(d.title, DEF_TITLE));\n      var message = pickText(st && st.message, pickText(d.message, DEF_MESSAGE));\n      var end = (st && st.estimatedEnd) || d.estimatedEnd || null;\n      return { title: title, message: message, estimatedEnd: end };\n    }\n\n    function fmtEnd(iso, l) {\n      if (!iso) return '';\n      var d = new Date(iso);\n      if (isNaN(d.getTime())) return '';\n      var s;\n      try {\n        s = new Intl.DateTimeFormat(l === 'ko' ? 'ko-KR' : 'en-US', {\n          timeZone: 'Asia/Seoul', year: 'numeric', month: 'short', day: 'numeric',\n          hour: '2-digit', minute: '2-digit', hour12: false\n        }).format(d);\n      } catch (e) {\n        s = String(iso).replace('T', ' ').slice(0, 16) + ' UTC';\n      }\n      return l === 'ko' ? ('예상 복구 시각: ' + s + ' (KST)') : ('Estimated completion: ' + s + ' (KST)');\n    }\n\n    function ensureStyle() {\n      if (document.getElementById(STYLE_ID)) return;\n      var css = ''\n        + '#oc-maintenance-overlay{box-sizing:border-box;position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;z-index:2147483000;display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:center;justify-content:center;padding:20px;background:rgba(232,238,247,.94);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-family:\"Noto Sans KR\",system-ui,-apple-system,\"Segoe UI\",\"Malgun Gothic\",sans-serif;line-height:1.6;color:#16202e;overflow-y:auto;-webkit-overflow-scrolling:touch}'\n        + '#oc-maintenance-overlay *{box-sizing:border-box}'\n        + '#oc-maintenance-overlay .ocmm-card{width:100%;max-width:520px;background:#fff;border:1px solid #d6dde8;border-radius:24px;padding:28px 26px 24px;box-shadow:0 20px 60px rgba(22,32,46,.16);text-align:center;margin:auto}'\n        + '#oc-maintenance-overlay .ocmm-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:18px}'\n        + '#oc-maintenance-overlay .ocmm-brand{display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:15px;letter-spacing:-.02em;color:#16202e}'\n        + '#oc-maintenance-overlay .ocmm-mark{display:inline-block;width:26px;height:17px;border-radius:5px;background:#2f5bff;position:relative}'\n        + '#oc-maintenance-overlay .ocmm-mark:after{content:\"\";position:absolute;left:3px;top:4px;width:8px;height:5px;border-radius:2px;background:rgba(255,255,255,.8)}'\n        + '#oc-maintenance-overlay .ocmm-lang{display:inline-flex;gap:4px;background:#eef2f8;border-radius:999px;padding:3px}'\n        + '#oc-maintenance-overlay .ocmm-lang button{border:0;background:transparent;color:#5b6678;font:inherit;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;cursor:pointer;line-height:1.4;min-height:0;min-width:0}'\n        + '#oc-maintenance-overlay .ocmm-lang button.ocmm-on{background:#fff;color:#16202e;box-shadow:0 1px 3px rgba(22,32,46,.15)}'\n        + '#oc-maintenance-overlay .ocmm-icon{width:64px;height:64px;margin:2px auto 14px;border-radius:20px;background:#fff6e5;color:#b26a00;display:flex;align-items:center;justify-content:center;font-size:32px;line-height:1}'\n        + '#oc-maintenance-overlay h1{font-size:22px;font-weight:800;letter-spacing:-.03em;margin:0 0 10px;padding:0;color:#16202e;line-height:1.35;border:0;background:none}'\n        + '#oc-maintenance-overlay .ocmm-msg{font-size:15px;color:#3d495c;margin:0 0 16px;white-space:pre-line;word-break:keep-all;overflow-wrap:anywhere}'\n        + '#oc-maintenance-overlay .ocmm-end{display:none;font-size:13px;font-weight:700;color:#8a5300;background:#fff6e5;border:1px solid #f5d79a;border-radius:12px;padding:9px 12px;margin:0 0 16px;word-break:keep-all}'\n        + '#oc-maintenance-overlay .ocmm-end.ocmm-show{display:block}'\n        + '#oc-maintenance-overlay .ocmm-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}'\n        + '#oc-maintenance-overlay .ocmm-btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:9px 18px;border-radius:999px;border:1px solid #d6dde8;background:#fff;color:#16202e;font:inherit;font-size:14px;font-weight:700;text-decoration:none;cursor:pointer;line-height:1.4}'\n        + '#oc-maintenance-overlay .ocmm-btn.ocmm-primary{background:#16202e;border-color:#16202e;color:#fff}'\n        + '@media (prefers-color-scheme: dark){'\n        + '#oc-maintenance-overlay{background:rgba(10,15,23,.94);color:#eef2f8}'\n        + '#oc-maintenance-overlay .ocmm-card{background:#171e29;border-color:#2a3342;box-shadow:0 20px 60px rgba(0,0,0,.5)}'\n        + '#oc-maintenance-overlay .ocmm-brand,#oc-maintenance-overlay h1{color:#eef2f8}'\n        + '#oc-maintenance-overlay .ocmm-msg{color:#b7c2d4}'\n        + '#oc-maintenance-overlay .ocmm-lang{background:#222b39}'\n        + '#oc-maintenance-overlay .ocmm-lang button{color:#9aa6b8}'\n        + '#oc-maintenance-overlay .ocmm-lang button.ocmm-on{background:#2f3a4c;color:#eef2f8;box-shadow:none}'\n        + '#oc-maintenance-overlay .ocmm-icon{background:#3a2f14;color:#f5c26b}'\n        + '#oc-maintenance-overlay .ocmm-end{background:#3a2f14;border-color:#6b5420;color:#f5c26b}'\n        + '#oc-maintenance-overlay .ocmm-btn{background:#171e29;border-color:#2a3342;color:#eef2f8}'\n        + '#oc-maintenance-overlay .ocmm-btn.ocmm-primary{background:#eef2f8;border-color:#eef2f8;color:#171e29}'\n        + '}';\n      var st = document.createElement('style');\n      st.id = STYLE_ID;\n      st.type = 'text/css';\n      if (st.styleSheet) st.styleSheet.cssText = css;\n      else st.appendChild(document.createTextNode(css));\n      (document.head || document.getElementsByTagName('head')[0] || document.documentElement).appendChild(st);\n    }\n\n    function build() {\n      ensureStyle();\n      host = document.createElement('div');\n      host.id = OVERLAY_ID;\n      host.setAttribute('role', 'dialog');\n      host.setAttribute('aria-modal', 'true');\n      host.setAttribute('aria-label', 'Maintenance');\n\n      var card = document.createElement('div'); card.className = 'ocmm-card';\n      var top = document.createElement('div'); top.className = 'ocmm-top';\n      var brand = document.createElement('span'); brand.className = 'ocmm-brand';\n      var mark = document.createElement('span'); mark.className = 'ocmm-mark'; brand.appendChild(mark);\n      brand.appendChild(document.createTextNode('OpenCard'));\n      var langs = document.createElement('span'); langs.className = 'ocmm-lang';\n      var bKo = document.createElement('button'); bKo.type = 'button'; bKo.textContent = '한국어';\n      var bEn = document.createElement('button'); bEn.type = 'button'; bEn.textContent = 'EN';\n      bKo.onclick = function () { lang = 'ko'; render(); };\n      bEn.onclick = function () { lang = 'en'; render(); };\n      langs.appendChild(bKo); langs.appendChild(bEn);\n      top.appendChild(brand); top.appendChild(langs);\n\n      var icon = document.createElement('div'); icon.className = 'ocmm-icon'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = '\\uD83D\\uDEA7';\n      var h = document.createElement('h1'); h.id = 'ocmm-title';\n      var msg = document.createElement('p'); msg.id = 'ocmm-msg'; msg.className = 'ocmm-msg';\n      var end = document.createElement('div'); end.id = 'ocmm-end'; end.className = 'ocmm-end';\n      var actions = document.createElement('div'); actions.className = 'ocmm-actions';\n      var retry = document.createElement('button'); retry.type = 'button'; retry.className = 'ocmm-btn ocmm-primary';\n      retry.onclick = function () { poll(true); };\n      var status = document.createElement('a'); status.className = 'ocmm-btn'; status.href = 'https://status.opencard.uk/'; status.target = '_blank'; status.rel = 'noopener';\n      actions.appendChild(retry); actions.appendChild(status);\n\n      card.appendChild(top); card.appendChild(icon); card.appendChild(h); card.appendChild(msg); card.appendChild(end); card.appendChild(actions);\n      host.appendChild(card);\n      els = { h: h, msg: msg, end: end, retry: retry, status: status, bKo: bKo, bEn: bEn };\n      return host;\n    }\n\n    function render() {\n      if (!current || !els) return;\n      var l = curLang();\n      els.h.textContent = current.title[l] || current.title.ko || DEF_TITLE.ko;\n      els.msg.textContent = current.message[l] || current.message.ko || DEF_MESSAGE.ko;\n      var e = fmtEnd(current.estimatedEnd, l);\n      els.end.textContent = e;\n      els.end.className = 'ocmm-end' + (e ? ' ocmm-show' : '');\n      els.retry.textContent = LABEL.retry[l];\n      els.status.textContent = LABEL.status[l];\n      els.bKo.className = l === 'ko' ? 'ocmm-on' : '';\n      els.bEn.className = l === 'en' ? 'ocmm-on' : '';\n    }\n\n    function show() {\n      if (!host) build();\n      if (host.parentNode) { render(); return; }\n      var b = document.body;\n      if (!b) return;\n      try {\n        prevOverflow = { h: document.documentElement.style.overflow, b: b.style.overflow };\n        document.documentElement.style.overflow = 'hidden';\n        b.style.overflow = 'hidden';\n      } catch (e) { prevOverflow = null; }\n      b.appendChild(host);\n      render();\n    }\n\n    function hide() {\n      if (host && host.parentNode) host.parentNode.removeChild(host);\n      if (prevOverflow) {\n        try {\n          document.documentElement.style.overflow = prevOverflow.h;\n          document.body.style.overflow = prevOverflow.b;\n        } catch (e) { /* ignore */ }\n        prevOverflow = null;\n      }\n    }\n\n    function schedule() {\n      if (timer) { clearTimeout(timer); timer = null; }\n      var delay = current ? 15000 : 60000;\n      timer = setTimeout(function () { poll(false); }, delay);\n    }\n\n    function apply(data) {\n      current = activeFor(data);\n      if (current) show();\n      else hide();\n      schedule();\n    }\n\n    function request(cb) {\n      if (inflight) return;\n      inflight = true;\n      var done = false;\n      function finish(ok, data) {\n        if (done) return;\n        done = true;\n        inflight = false;\n        lastFetch = Date.now();\n        try { cb(ok, data); } catch (e) { /* ignore */ }\n      }\n      try {\n        var x = new XMLHttpRequest();\n        x.open('GET', API_URL + (API_URL.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now(), true);\n        x.timeout = 3000;\n        x.onreadystatechange = function () {\n          if (x.readyState !== 4) return;\n          if (x.status >= 200 && x.status < 300) {\n            var d = null;\n            try { d = JSON.parse(x.responseText); } catch (e) { d = null; }\n            if (d && d.ok === true) finish(true, d);\n            else finish(false, null);\n          } else finish(false, null);\n        };\n        x.ontimeout = function () { finish(false, null); };\n        x.onerror = function () { finish(false, null); };\n        x.onabort = function () { finish(false, null); };\n        x.send();\n      } catch (e) { finish(false, null); }\n    }\n\n    function poll(force) {\n      if (inflight) return;\n      if (!force && document.hidden) { schedule(); return; }\n      request(function (ok, data) {\n        if (ok) apply(data);\n        else schedule(); // fail-open: keep the page as it is\n      });\n    }\n\n    try {\n      document.addEventListener('visibilitychange', function () {\n        if (!document.hidden && Date.now() - lastFetch > 10000) poll(true);\n      });\n    } catch (e) { /* ignore */ }\n    try {\n      if (window.MutationObserver) {\n        new MutationObserver(function () { if (current && els) render(); })\n          .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });\n      }\n    } catch (e) { /* ignore */ }\n    window.__ocMaintRefresh = function () { poll(true); };\n\n    function start() { poll(true); }\n    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);\n    else start();\n  } catch (e) {\n    /* fail-open: never break the host page */\n  }\n})();\n", "/privacy.html": "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>개인정보처리방침 · OpenCard Go</title>\n<meta name=\"description\" content=\"OpenCard Go(go.opencard.uk) 개인정보처리방침 — 수집 항목, 이용 목적, 보관·파기, 제3자 처리(Cloudflare·OpenCard One), 저장소 사용 안내 (KO/EN).\">\n<meta name=\"robots\" content=\"index, follow\">\n<link rel=\"canonical\" href=\"https://go.opencard.uk/privacy\">\n<link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/privacy\">\n<link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/privacy?lang=en\">\n<meta property=\"og:title\" content=\"개인정보처리방침 · OpenCard Go\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:url\" content=\"https://go.opencard.uk/privacy\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/styles.css\">\n</head>\n<body data-title-ko=\"개인정보처리방침 · OpenCard Go\" data-title-en=\"Privacy Policy · OpenCard Go\">\n<header class=\"topbar\">\n  <div class=\"wrap topbar-inner\">\n    <a class=\"brand\" href=\"/\" aria-label=\"OpenCard Go\">\n      <span class=\"brand-mark\" aria-hidden=\"true\">\n        <svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <span class=\"brand-text\">\n        <strong>OpenCard Go</strong>\n        <span class=\"brand-sub\" data-lang-label=\"brandSub\">짧은 링크 서비스</span>\n      </span>\n    </a>\n    <nav class=\"topnav\" aria-label=\"Main\">\n      <a class=\"topnav-link\" href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\" data-lang-label=\"navHome\">OpenCard 홈</a>\n      <div class=\"lang-switch\" role=\"group\" aria-label=\"Language / 언어\">\n        <button type=\"button\" data-lang=\"ko\" aria-pressed=\"true\">KO</button>\n        <button type=\"button\" data-lang=\"en\" aria-pressed=\"false\">EN</button>\n      </div>\n    </nav>\n  </div>\n</header>\n\n<div class=\"legal-wrap\">\n  <a class=\"legal-back\" href=\"/\" data-lang-label=\"back\">← OpenCard Go로 돌아가기</a>\n\n  <div data-lang-block=\"ko\">\n    <div class=\"legal-box\">\n      <h1>개인정보처리방침</h1>\n      <p class=\"legal-meta\">시행일: 2026년 12월 22일 · 서비스: OpenCard Go (go.opencard.uk)</p>\n\n      <h2>1. 처리하는 정보</h2>\n      <p>OpenCard Go는 서비스 제공에 필요한 최소한의 정보만 처리합니다.</p>\n      <ul>\n        <li><b>단축 링크 정보</b>: 이용자가 입력한 원본 URL, 단축 코드·커스텀 슬러그, 만료 기간, 리다이렉트 방식(301/302), 생성 시각</li>\n        <li><b>이용 통계</b>: 리다이렉트(클릭) 횟수, 최근 접속 시각 — 개인 식별 목적이 아닌 링크별 집계 통계입니다.</li>\n        <li><b>OpenCard One 로그인 시</b>: 계정 식별자(sub), 이메일 주소, 이름, 프로필 사진 URL. 이 정보는 OpenCard One(<a href=\"https://account.opencard.uk/\">account.opencard.uk</a>) OAuth 2.0 인증을 통해 제공받으며, 내 단축 링크 목록 표시와 소유권 확인에만 사용합니다.</li>\n        <li><b>브라우저 저장소</b>: 비로그인 이용자의 링크 관리 토큰(로컬 저장소), 언어 설정, 로그인 세션 토큰(탭을 닫으면 사라지는 sessionStorage).</li>\n        <li><b>기술적 정보</b>: 남용 방지를 위한 요청 빈도 제한에 IP 주소를 서버 메모리에서 일시적으로만 사용하며, 데이터베이스에 저장하지 않습니다.</li>\n      </ul>\n\n      <h2>2. 이용 목적</h2>\n      <ul>\n        <li>URL 단축, 리다이렉트 및 만료 처리</li>\n        <li>클릭 수·최근 접속 시각 등 링크별 통계 제공</li>\n        <li>OpenCard One 계정과 단축 링크의 소유권 연결 및 목록·삭제 관리</li>\n        <li>피싱·악성 링크 차단과 서비스 남용 방지</li>\n      </ul>\n      <p>광고·마케팅 목적의 프로파일링이나 제3자 판매를 하지 않습니다.</p>\n\n      <h2>3. 보관 기간 및 파기</h2>\n      <ul>\n        <li>단축 링크 정보와 클릭 통계는 이용자가 삭제하거나 링크가 만료·정리될 때까지 보관됩니다.</li>\n        <li>만료된 링크는 연결이 중단(HTTP 410)되고 정리 과정에서 삭제될 수 있습니다.</li>\n        <li>비로그인 관리 토큰은 원본을 저장하지 않고 SHA-256 해시로만 보관합니다.</li>\n        <li>삭제 요청 또는 목적 달성 시 지체 없이 파기하며, 삭제된 정보는 복구할 수 없습니다.</li>\n      </ul>\n\n      <h2>4. 제3자 서비스 및 처리 위탁</h2>\n      <ul>\n        <li><b>Cloudflare</b>: 서비스는 Cloudflare Workers와 Workers KV 위에서 동작하며, 데이터는 Cloudflare의 글로벌 인프라에 저장됩니다.</li>\n        <li><b>OpenCard One</b>(account.opencard.uk): 로그인한 경우에 한해 계정 인증과 프로필 정보 조회에 사용합니다.</li>\n        <li><b>외부 웹사이트</b>: 단축 링크를 열면 해당 외부 사이트로 이동하며, 이후의 개인정보 처리는 그 사이트의 방침을 따릅니다. OpenCard Go는 이동 대상 사이트에 이용자 정보를 전달하지 않습니다.</li>\n      </ul>\n\n      <h2>5. 쿠키 및 브라우저 저장소</h2>\n      <p>OpenCard Go는 광고·추적 쿠키를 사용하지 않습니다. 언어 설정과 비로그인 링크 목록은 브라우저 로컬 저장소(localStorage)에, OpenCard One 로그인 세션은 탭 단위 저장소(sessionStorage)에 보관됩니다. 브라우저 저장소는 언제든지 브라우저 설정에서 삭제할 수 있으며, 삭제 시 비로그인 링크의 관리 토큰도 함께 사라집니다.</p>\n\n      <h2>6. 이용자의 권리</h2>\n      <ul>\n        <li>내 단축 링크 목록에서 언제든지 링크를 확인·삭제할 수 있습니다.</li>\n        <li>OpenCard One 로그아웃으로 세션을 종료할 수 있습니다.</li>\n        <li>계정과 연결된 정보의 열람·정정·삭제를 <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>로 요청할 수 있습니다. 본인 확인 후 지체 없이 처리합니다.</li>\n      </ul>\n\n      <h2>7. 안전성 확보 조치</h2>\n      <p>전 구간 HTTPS 통신, 관리자 토큰 기반 접근 제어, 비밀번호·시크릿의 저장소 배제, 피싱·악성 도메인 차단 검증을 적용합니다.</p>\n\n      <h2>8. 아동·청소년 및 법정대리인</h2>\n      <p>미성년자도 서비스를 이용할 수 있습니다. 법정대리인이 미성년자의 정보 열람·삭제를 요청하는 경우 본인 확인 후 처리합니다.</p>\n\n      <h2>9. 방침의 변경 및 문의</h2>\n      <p>본 방침이 변경되는 경우 서비스 화면에 게시하며, 중요한 변경은 시행일 이전에 안내합니다. 개인정보 관련 문의는 <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>로 연락해 주시기 바랍니다.</p>\n    </div>\n  </div>\n\n  <div data-lang-block=\"en\" class=\"hidden\">\n    <div class=\"legal-box\">\n      <h1>Privacy Policy</h1>\n      <p class=\"legal-meta\">Effective: December 22, 2026 · Service: OpenCard Go (go.opencard.uk)</p>\n\n      <h2>1. Information we process</h2>\n      <p>OpenCard Go processes only the minimum information needed to run the Service.</p>\n      <ul>\n        <li><b>Short link data</b>: the original URL you enter, the short code or custom slug, expiry, redirect type (301/302) and creation time.</li>\n        <li><b>Usage statistics</b>: redirect (click) count and last-access time — aggregate per-link statistics, not used to identify individuals.</li>\n        <li><b>When signed in with OpenCard One</b>: account identifier (sub), email address, name and profile picture URL. This is provided through OpenCard One (<a href=\"https://account.opencard.uk/\">account.opencard.uk</a>) OAuth 2.0 and used only to show your links and confirm ownership.</li>\n        <li><b>Browser storage</b>: the manage token for links created without signing in (localStorage), language preference, and the sign-in session token (sessionStorage, cleared when the tab closes).</li>\n        <li><b>Technical data</b>: the IP address is used only transiently in server memory for per-IP rate limiting and is not stored in our database.</li>\n      </ul>\n\n      <h2>2. How we use it</h2>\n      <ul>\n        <li>Shortening URLs, handling redirects and expiry</li>\n        <li>Providing per-link click counts and last-access statistics</li>\n        <li>Linking short links to your OpenCard One account for listing and deletion</li>\n        <li>Blocking phishing/malicious links and preventing abuse</li>\n      </ul>\n      <p>We do not run advertising or marketing profiling, and we never sell your information.</p>\n\n      <h2>3. Retention and deletion</h2>\n      <ul>\n        <li>Short link data and click statistics are kept until you delete them or the link expires and is cleaned up.</li>\n        <li>Expired links stop redirecting (HTTP 410) and may be deleted during cleanup.</li>\n        <li>Anonymous manage tokens are stored only as SHA-256 hashes, never in plain text.</li>\n        <li>We delete data promptly upon request or when no longer needed. Deleted data cannot be recovered.</li>\n      </ul>\n\n      <h2>4. Third-party services</h2>\n      <ul>\n        <li><b>Cloudflare</b>: the Service runs on Cloudflare Workers and Workers KV, so data is stored on Cloudflare's global infrastructure.</li>\n        <li><b>OpenCard One</b> (account.opencard.uk): used only when you sign in, for authentication and profile retrieval.</li>\n        <li><b>External websites</b>: opening a short link navigates to a third-party site, whose own privacy policy then applies. OpenCard Go does not pass your information to the destination site.</li>\n      </ul>\n\n      <h2>5. Cookies and browser storage</h2>\n      <p>OpenCard Go uses no advertising or tracking cookies. Language preferences and anonymous link entries live in localStorage; your OpenCard One sign-in session lives in sessionStorage for the tab. You can clear browser storage at any time from your browser settings — note that clearing it also removes the manage tokens for anonymous links.</p>\n\n      <h2>6. Your rights</h2>\n      <ul>\n        <li>You can view and delete any link you created under My links.</li>\n        <li>You can end your session by signing out of OpenCard One.</li>\n        <li>You can request access, correction or deletion of your account-linked data at <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>. We process verified requests promptly.</li>\n      </ul>\n\n      <h2>7. Security measures</h2>\n      <p>We use HTTPS everywhere, token-based admin access control, keep secrets out of source code, and validate links against phishing and malicious domains.</p>\n\n      <h2>8. Children and legal guardians</h2>\n      <p>Minors may use the Service. A legal guardian may request access to or deletion of a minor's information; we handle such requests after verifying the relationship.</p>\n\n      <h2>9. Changes and contact</h2>\n      <p>We will post changes to this policy on the Service and announce material changes before they take effect. Privacy questions can be sent to <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>.</p>\n    </div>\n  </div>\n</div>\n\n<footer>\n  <div class=\"wrap footer-inner\">\n    <nav class=\"footer-links\" aria-label=\"Footer\">\n      <a href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\">www.opencard.uk</a>\n      <a href=\"https://account.opencard.uk\" target=\"_blank\" rel=\"noopener\">OpenCard One</a>\n      <a href=\"/terms\">이용약관 · Terms</a>\n      <a href=\"/privacy\">개인정보처리방침 · Privacy</a>\n      <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>\n    </nav>\n    <span class=\"footer-copy\">© 2026 OpenCard · go.opencard.uk</span>\n  </div>\n</footer>\n<script src=\"/legal.js\"></script>\n<script src=\"/maint.js\" defer></script>\n</body>\n</html>\n", "/robots.txt": "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /qr/\nDisallow: /oauth/\n\nSitemap: https://go.opencard.uk/sitemap.xml\n", "/sitemap.xml": "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"\n        xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n  <url>\n    <loc>https://go.opencard.uk/</loc>\n    <lastmod>2026-12-22</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n    <xhtml:link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/?lang=en\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"https://go.opencard.uk/\"/>\n  </url>\n  <url>\n    <loc>https://go.opencard.uk/terms</loc>\n    <lastmod>2026-12-22</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.3</priority>\n    <xhtml:link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/terms\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/terms?lang=en\"/>\n  </url>\n  <url>\n    <loc>https://go.opencard.uk/privacy</loc>\n    <lastmod>2026-12-22</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.3</priority>\n    <xhtml:link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/privacy\"/>\n    <xhtml:link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/privacy?lang=en\"/>\n  </url>\n</urlset>\n", "/styles.css": "/* OpenCard Go — go.opencard.uk */\n@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css');\n\n:root {\n  --bg: #060a13;\n  --bg-2: #0a1120;\n  --card: rgba(15, 24, 43, 0.82);\n  --card-solid: #0e172b;\n  --card-2: rgba(20, 31, 55, 0.72);\n  --border: rgba(148, 163, 184, 0.14);\n  --border-strong: rgba(148, 163, 184, 0.26);\n  --text: #e9effc;\n  --muted: #90a2c0;\n  --dim: #64748b;\n  --accent: #2f5bff;\n  --accent-2: #6b8cff;\n  --violet: #7c5cff;\n  --ok: #22c55e;\n  --ok-soft: rgba(34, 197, 94, 0.14);\n  --warn: #f59e0b;\n  --warn-soft: rgba(245, 158, 11, 0.14);\n  --bad: #ef4444;\n  --bad-soft: rgba(239, 68, 68, 0.14);\n  --radius: 18px;\n  --radius-sm: 12px;\n  --shadow: 0 18px 50px rgba(0, 0, 0, 0.35);\n  --font: 'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;\n  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;\n}\n\n* { box-sizing: border-box; }\n\nhtml { scroll-behavior: smooth; }\n\nbody {\n  margin: 0;\n  min-height: 100vh;\n  background: var(--bg);\n  color: var(--text);\n  font-family: var(--font);\n  font-size: 15px;\n  line-height: 1.55;\n  letter-spacing: -0.01em;\n  -webkit-font-smoothing: antialiased;\n  overflow-x: hidden;\n}\n\nbody::before {\n  content: \"\";\n  position: fixed;\n  inset: 0;\n  z-index: -2;\n  background:\n    radial-gradient(900px 520px at 15% -8%, rgba(47, 91, 255, 0.20), transparent 62%),\n    radial-gradient(760px 480px at 92% 2%, rgba(124, 92, 255, 0.16), transparent 60%),\n    radial-gradient(800px 520px at 50% 108%, rgba(34, 197, 94, 0.08), transparent 64%),\n    linear-gradient(180deg, #070c17 0%, #060a13 46%, #060a13 100%);\n}\n\nbody::after {\n  content: \"\";\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-image: linear-gradient(rgba(148, 163, 184, 0.045) 1px, transparent 1px),\n    linear-gradient(90deg, rgba(148, 163, 184, 0.045) 1px, transparent 1px);\n  background-size: 56px 56px;\n  mask-image: radial-gradient(circle at 50% 0%, black, transparent 72%);\n  -webkit-mask-image: radial-gradient(circle at 50% 0%, black, transparent 72%);\n}\n\na { color: var(--accent-2); text-decoration: none; }\na:hover { text-decoration: underline; }\n\n.wrap { width: 100%; max-width: 1080px; margin: 0 auto; padding: 0 22px; }\n.hidden { display: none !important; }\n.muted { color: var(--muted); }\n.small { font-size: 13px; }\n.mono { font-family: var(--mono); }\n\n/* ---------- Top bar ---------- */\n.topbar {\n  position: sticky;\n  top: 0;\n  z-index: 30;\n  backdrop-filter: blur(16px);\n  -webkit-backdrop-filter: blur(16px);\n  background: rgba(6, 10, 19, 0.72);\n  border-bottom: 1px solid var(--border);\n}\n.topbar-inner { display: flex; align-items: center; justify-content: space-between; gap: 14px; height: 64px; }\n.brand { display: inline-flex; align-items: center; gap: 12px; color: var(--text); text-decoration: none; min-width: 0; }\n.brand:hover { text-decoration: none; }\n.brand-mark {\n  width: 38px; height: 38px; flex: none; border-radius: 11px;\n  display: inline-flex; align-items: center; justify-content: center;\n  background: linear-gradient(135deg, #2f5bff, #7c5cff);\n  box-shadow: 0 8px 24px rgba(47, 91, 255, 0.38);\n  color: #fff;\n}\n.brand-text { display: flex; flex-direction: column; line-height: 1.15; min-width: 0; }\n.brand-text strong { font-size: 16.5px; font-weight: 800; letter-spacing: -0.02em; white-space: nowrap; }\n.brand-sub { font-size: 11.5px; color: var(--muted); font-weight: 600; letter-spacing: 0.02em; }\n.topnav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }\n.topnav-link { color: var(--muted); font-size: 13.5px; font-weight: 600; padding: 8px 10px; border-radius: 10px; }\n.topnav-link:hover { color: var(--text); text-decoration: none; background: rgba(148, 163, 184, 0.08); }\n.lang-switch {\n  display: inline-flex; padding: 3px; gap: 2px; border-radius: 11px;\n  background: rgba(148, 163, 184, 0.10); border: 1px solid var(--border);\n}\n.lang-switch button {\n  border: 0; background: transparent; color: var(--muted); font: inherit; font-size: 12.5px; font-weight: 700;\n  padding: 6px 11px; border-radius: 8px; cursor: pointer; transition: background 0.15s, color 0.15s;\n}\n.lang-switch button[aria-pressed=\"true\"] { background: var(--accent); color: #fff; box-shadow: 0 4px 14px rgba(47, 91, 255, 0.35); }\n\n/* ---------- Auth chip ---------- */\n.auth-area { display: inline-flex; align-items: center; gap: 6px; }\n.account-chip {\n  display: inline-flex; align-items: center; gap: 7px; max-width: 230px;\n  padding: 5px 8px 5px 5px; border-radius: 999px; border: 1px solid var(--border);\n  background: rgba(148, 163, 184, 0.08); font-size: 12.5px; font-weight: 650; color: var(--text);\n}\n.account-chip img, .account-avatar {\n  width: 24px; height: 24px; border-radius: 50%; flex: none; object-fit: cover;\n  background: linear-gradient(135deg, #2f5bff, #7c5cff); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800;\n}\n.account-chip .acc-email { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.account-chip .acc-label { color: var(--muted); font-size: 11px; font-weight: 600; }\n.mini-btn {\n  font-size: 12px; font-weight: 700; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--border-strong);\n  background: transparent; color: var(--muted); cursor: pointer; font-family: inherit; white-space: nowrap;\n}\n.mini-btn:hover { color: var(--text); background: rgba(148, 163, 184, 0.1); }\n.mini-btn.danger { color: #fca5a5; border-color: rgba(239, 68, 68, 0.35); }\n.mini-btn.danger:hover { background: rgba(239, 68, 68, 0.12); }\n\n/* ---------- Buttons ---------- */\n.btn {\n  appearance: none; border: 1px solid var(--border-strong); background: rgba(148, 163, 184, 0.08); color: var(--text);\n  font: inherit; font-size: 13.5px; font-weight: 700; padding: 9px 15px; border-radius: 11px; cursor: pointer;\n  display: inline-flex; align-items: center; justify-content: center; gap: 7px; text-decoration: none;\n  transition: transform 0.12s, background 0.15s, border-color 0.15s; white-space: nowrap;\n}\n.btn:hover { background: rgba(148, 163, 184, 0.16); text-decoration: none; }\n.btn:active { transform: scale(0.97); }\n.btn.primary { background: var(--accent); border-color: transparent; color: #fff; box-shadow: 0 8px 22px rgba(47, 91, 255, 0.35); }\n.btn.primary:hover { background: #3f6bff; }\n.btn.onone { background: linear-gradient(135deg, #2f5bff, #7c5cff); border-color: transparent; color: #fff; box-shadow: 0 8px 22px rgba(74, 91, 255, 0.32); }\n.btn.onone:hover { filter: brightness(1.07); }\n.btn.sm { font-size: 12.5px; padding: 7px 11px; border-radius: 9px; }\n.btn:disabled { opacity: 0.55; cursor: default; }\n.btn .spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.35); border-top-color: #fff; animation: spin 0.7s linear infinite; display: none; }\n.btn.loading .spinner { display: inline-block; }\n.btn.loading svg { display: none; }\n@keyframes spin { to { transform: rotate(360deg); } }\n\n/* ---------- Main / cards ---------- */\nmain { padding: 26px 0 40px; }\n.card {\n  background: var(--card);\n  border: 1px solid var(--border);\n  border-radius: var(--radius);\n  box-shadow: var(--shadow);\n  backdrop-filter: blur(10px);\n  -webkit-backdrop-filter: blur(10px);\n}\n\n/* ---------- Hero ---------- */\n.hero { padding: 28px 26px 24px; position: relative; overflow: hidden; }\n.hero::before {\n  content: \"\"; position: absolute; inset: 0; pointer-events: none;\n  background: radial-gradient(560px 240px at 10% 0%, rgba(47, 91, 255, 0.18), transparent 70%),\n    radial-gradient(420px 220px at 92% 10%, rgba(124, 92, 255, 0.14), transparent 70%);\n}\n.hero-main { position: relative; display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }\n.hero-mark {\n  width: 56px; height: 56px; flex: none; border-radius: 16px; color: #fff;\n  display: inline-flex; align-items: center; justify-content: center;\n  background: linear-gradient(135deg, #2f5bff, #7c5cff);\n  box-shadow: 0 12px 30px rgba(47, 91, 255, 0.42);\n}\n.hero-copy { flex: 1 1 320px; min-width: 0; }\n.hero-copy h1 { margin: 0 0 5px; font-size: clamp(23px, 3.4vw, 31px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.24; }\n.hero-copy h1 .accent { background: linear-gradient(90deg, #6b8cff, #a78bfa); -webkit-background-clip: text; background-clip: text; color: transparent; }\n.hero-sub { margin: 0; color: var(--muted); font-size: 13.5px; }\n.hero-stats { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 22px; }\n.stat { background: var(--card-2); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 13px 14px; min-width: 0; }\n.stat-label { display: block; color: var(--muted); font-size: 12px; font-weight: 600; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.stat strong { font-size: clamp(18px, 2.4vw, 22px); font-weight: 800; letter-spacing: -0.02em; display: block; white-space: nowrap; font-variant-numeric: tabular-nums; }\n\n/* ---------- Sections ---------- */\n.section { margin-top: 26px; }\n.section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0 4px 12px; flex-wrap: wrap; }\n.section-head h2 { margin: 0; font-size: 17px; font-weight: 800; letter-spacing: -0.02em; }\n.section-head .sub { color: var(--muted); font-size: 12.5px; }\n\n/* ---------- Shorten form ---------- */\n.shorten-card { padding: 22px 22px 20px; position: relative; overflow: hidden; }\n.shorten-card::before {\n  content: \"\"; position: absolute; inset: 0; pointer-events: none;\n  background: radial-gradient(460px 200px at 88% 0%, rgba(47, 91, 255, 0.10), transparent 70%);\n}\n.shorten-form { position: relative; }\n.field-label { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12.5px; font-weight: 700; color: var(--muted); margin-bottom: 7px; }\n.url-row { display: flex; gap: 9px; flex-wrap: wrap; }\n.url-input-wrap {\n  flex: 1 1 320px; min-width: 0; display: flex; align-items: center; gap: 8px;\n  background: rgba(6, 10, 19, 0.66); border: 1px solid var(--border-strong); border-radius: 13px;\n  padding: 0 13px; height: 52px; transition: border-color 0.15s, box-shadow 0.15s;\n}\n.url-input-wrap:focus-within { border-color: var(--accent-2); box-shadow: 0 0 0 3px rgba(47, 91, 255, 0.22); }\n.url-input-wrap svg { flex: none; color: var(--muted); }\n.url-input-wrap input {\n  flex: 1; min-width: 0; border: 0; outline: none; background: transparent; color: var(--text);\n  font: inherit; font-size: 15px; height: 100%;\n}\n.url-input-wrap input::placeholder { color: var(--dim); }\n.shorten-submit { height: 52px; padding: 0 22px; border-radius: 13px; font-size: 14.5px; gap: 8px; }\n.opts-grid { display: grid; grid-template-columns: 1.25fr 1fr 1fr; gap: 10px 12px; margin-top: 13px; }\n.field label { display: block; font-size: 12px; font-weight: 700; color: var(--muted); margin-bottom: 5px; }\n.field input[type=\"text\"], .field input[type=\"password\"], .field input[type=\"url\"], .field select, .field textarea {\n  width: 100%; background: rgba(6, 10, 19, 0.6); border: 1px solid var(--border-strong); border-radius: 10px;\n  color: var(--text); font: inherit; font-size: 14px; padding: 9px 11px; outline: none; height: 42px;\n}\n.field textarea { height: auto; min-height: 76px; resize: vertical; }\n.field input:focus, .field select:focus, .field textarea:focus { border-color: var(--accent-2); box-shadow: 0 0 0 3px rgba(47, 91, 255, 0.18); }\n.slug-wrap { display: flex; align-items: center; background: rgba(6, 10, 19, 0.6); border: 1px solid var(--border-strong); border-radius: 10px; height: 42px; padding: 0 10px; gap: 2px; }\n.slug-wrap:focus-within { border-color: var(--accent-2); box-shadow: 0 0 0 3px rgba(47, 91, 255, 0.18); }\n.slug-wrap .prefix { color: var(--dim); font-size: 12.5px; font-weight: 650; white-space: nowrap; }\n.slug-wrap input { flex: 1; min-width: 0; border: 0 !important; outline: none; background: transparent !important; color: var(--text); font: inherit; font-size: 14px; height: 100%; padding: 0 2px !important; box-shadow: none !important; }\n.form-msg { margin-top: 11px; font-size: 13px; font-weight: 650; min-height: 1.2em; }\n.form-msg.ok { color: #86efac; }\n.form-msg.err { color: #fca5a5; }\n.hint-line { margin: 8px 2px 0; color: var(--dim); font-size: 12px; line-height: 1.55; }\n\n/* ---------- Result card ---------- */\n.result-card { margin-top: 14px; padding: 20px 22px; border-color: rgba(47, 91, 255, 0.38); background: linear-gradient(180deg, rgba(47, 91, 255, 0.10), rgba(15, 24, 43, 0.85)); position: relative; overflow: hidden; }\n.result-grid { display: grid; grid-template-columns: minmax(0, 1fr) 150px; gap: 18px; align-items: start; }\n.result-main { min-width: 0; }\n.result-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 800; padding: 4px 9px; border-radius: 999px; background: var(--ok-soft); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.35); margin-bottom: 8px; }\n.short-link-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.short-url { font-family: var(--mono); font-size: clamp(17px, 2.5vw, 22px); font-weight: 700; letter-spacing: -0.02em; color: #cfe0ff; word-break: break-all; }\n.short-url a { color: #9db7ff; }\n.result-target { margin-top: 7px; color: var(--muted); font-size: 12.5px; word-break: break-all; line-height: 1.5; }\n.result-target b { color: #c7d4ea; font-weight: 650; }\n.result-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }\n.chip { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 650; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--border); background: rgba(148, 163, 184, 0.08); color: #c7d4ea; }\n.chip.ok { color: #86efac; border-color: rgba(34, 197, 94, 0.3); background: var(--ok-soft); }\n.chip.warn { color: #fcd34d; border-color: rgba(245, 158, 11, 0.3); background: var(--warn-soft); }\n.chip.bad { color: #fca5a5; border-color: rgba(239, 68, 68, 0.3); background: var(--bad-soft); }\n.result-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }\n.result-stat { border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; background: rgba(6, 10, 19, 0.35); min-width: 0; }\n.result-stat span { display: block; font-size: 11px; color: var(--muted); font-weight: 600; margin-bottom: 1px; }\n.result-stat strong { font-size: 15px; font-weight: 750; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }\n.result-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 13px; }\n.result-anon-note { margin: 11px 0 0; font-size: 12px; color: var(--muted); line-height: 1.6; }\n.qr-box { background: #fff; border-radius: 14px; padding: 8px; width: 150px; height: 150px; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.35); }\n.qr-box img { width: 100%; height: 100%; display: block; border-radius: 6px; }\n.qr-caption { text-align: center; color: var(--muted); font-size: 11.5px; margin-top: 6px; }\n\n/* ---------- Features ---------- */\n.features-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }\n.feature-card { padding: 16px 16px 15px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card-2); min-width: 0; }\n.feature-icon { width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: rgba(47, 91, 255, 0.16); color: #9db7ff; border: 1px solid rgba(47, 91, 255, 0.28); margin-bottom: 9px; }\n.feature-card h3 { margin: 0 0 4px; font-size: 14px; font-weight: 800; letter-spacing: -0.02em; }\n.feature-card p { margin: 0; color: var(--muted); font-size: 12.5px; line-height: 1.6; }\n\n/* ---------- Official links ---------- */\n.official-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }\n.official-card {\n  border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--card-2);\n  padding: 13px 13px 11px; min-width: 0; display: flex; flex-direction: column; gap: 5px; transition: border-color 0.15s, transform 0.12s, background 0.15s; overflow: hidden;\n}\n.official-card:hover { border-color: rgba(107, 140, 255, 0.45); background: rgba(24, 37, 64, 0.78); transform: translateY(-1px); }\n.official-code { font-family: var(--mono); font-size: 12px; font-weight: 700; color: #9db7ff; display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }\n.official-code > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.official-copy { flex: none; white-space: nowrap; }\n.official-title { font-size: 14.5px; font-weight: 750; letter-spacing: -0.015em; color: var(--text); }\n.official-title:hover { text-decoration: none; color: #fff; }\n.official-desc { color: var(--muted); font-size: 12px; line-height: 1.5; flex: 1; }\n.official-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 2px; font-size: 11.5px; color: var(--dim); font-variant-numeric: tabular-nums; }\n.official-copy { border: 1px solid var(--border); background: transparent; color: var(--muted); font: inherit; font-size: 11px; font-weight: 700; padding: 3px 7px; border-radius: 7px; cursor: pointer; }\n.official-copy:hover { color: var(--text); background: rgba(148, 163, 184, 0.12); }\n\n/* ---------- My links ---------- */\n.mylinks-card { overflow: hidden; }\n.mylinks-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 14px 18px; border-bottom: 1px solid var(--border); background: rgba(148, 163, 184, 0.04); }\n.mylinks-head .who { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--muted); font-weight: 600; min-width: 0; }\n.mylinks-head .who b { color: var(--text); font-weight: 750; }\n.mylinks-head .spacer { flex: 1; }\n.mylink-row { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 13px 18px; border-bottom: 1px solid var(--border); }\n.mylink-row:last-child { border-bottom: 0; }\n.mylink-main { min-width: 0; }\n.mylink-code { display: inline-flex; align-items: center; gap: 6px; font-family: var(--mono); font-size: 14px; font-weight: 700; color: #cfe0ff; word-break: break-all; }\n.mylink-code a { color: #9db7ff; }\n.mylink-target { color: var(--muted); font-size: 12px; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.mylink-stats { display: flex; flex-wrap: wrap; gap: 5px 12px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }\n.mylink-stats b { color: #c7d4ea; font-weight: 700; }\n.mylink-actions { display: flex; align-items: center; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }\n.empty-line { padding: 18px; color: var(--muted); font-size: 13.5px; text-align: center; }\n\n/* ---------- Info page (404 / expired) ---------- */\n.info-hero { text-align: center; padding: 44px 22px; margin-top: 24px; }\n.info-badge { display: inline-flex; align-items: center; font-size: 12px; font-weight: 800; letter-spacing: 0.04em; padding: 5px 11px; border-radius: 999px; background: var(--bad-soft); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.35); margin-bottom: 10px; }\n.info-hero h1 { margin: 0 0 4px; font-size: clamp(22px, 3vw, 28px); font-weight: 800; letter-spacing: -0.03em; }\n.info-en { color: #c7d4ea; font-weight: 650; margin: 0 0 12px; }\n.info-hero .btn { margin-top: 14px; }\n\n/* ---------- Toast ---------- */\n.toast {\n  position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 16px);\n  background: #101b33; border: 1px solid var(--border-strong); color: var(--text);\n  padding: 10px 16px; border-radius: 12px; font-size: 13px; font-weight: 650;\n  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.5); opacity: 0; pointer-events: none;\n  transition: opacity 0.2s, transform 0.2s; z-index: 60; max-width: min(92vw, 460px); text-align: center;\n}\n.toast.show { opacity: 1; transform: translate(-50%, 0); }\n.toast.err { border-color: rgba(239, 68, 68, 0.5); color: #fca5a5; }\n.toast.ok { border-color: rgba(34, 197, 94, 0.45); }\n\n/* ---------- Footer ---------- */\nfooter { border-top: 1px solid var(--border); padding: 22px 0 34px; margin-top: 12px; }\n.footer-inner { display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; justify-content: space-between; }\n.footer-links { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; }\n.footer-links a { color: var(--muted); font-weight: 600; padding: 5px 2px; }\n.footer-links a:hover { color: var(--text); }\n.footer-copy { color: var(--dim); font-size: 12px; }\n\n/* ---------- Legal pages ---------- */\n.legal-wrap { max-width: 860px; margin: 0 auto; padding: 28px 22px 60px; }\n.legal-wrap h1 { font-size: 25px; letter-spacing: -0.03em; margin: 8px 0 6px; }\n.legal-wrap h2 { font-size: 17px; margin: 26px 0 8px; letter-spacing: -0.02em; }\n.legal-wrap p, .legal-wrap li { color: #c3d0e6; font-size: 14px; line-height: 1.75; }\n.legal-wrap ul { padding-left: 20px; margin: 6px 0; }\n.legal-meta { color: var(--muted); font-size: 13px; margin-bottom: 18px; }\n.legal-back { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 13.5px; font-weight: 650; margin-bottom: 10px; }\n.legal-box { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 24px 26px; }\n@media (max-width: 640px) { .legal-box { padding: 18px 16px; } .legal-wrap { padding: 20px 14px 48px; } }\n\n/* ---------- Admin ---------- */\n.admin-wrap { max-width: 1040px; margin: 0 auto; padding: 22px 18px 60px; }\n.admin-panel { margin-top: 18px; }\n.admin-panel h2 { font-size: 16px; font-weight: 800; margin: 0 0 10px; letter-spacing: -0.02em; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.admin-panel .card { padding: 18px; }\n.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }\n.form-grid .full { grid-column: 1 / -1; }\n.admin-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 4px; }\n.admin-item { border: 1px solid var(--border); border-radius: 12px; padding: 11px 12px; margin-bottom: 8px; background: rgba(148, 163, 184, 0.045); }\n.admin-item .ai-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-weight: 750; font-size: 13.5px; }\n.admin-item .ai-head .spacer { flex: 1; }\n.admin-item .ai-sub { color: var(--muted); font-size: 12px; margin-top: 3px; line-height: 1.55; word-break: break-all; }\n.admin-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 12px; }\n.admin-msg { margin-top: 10px; font-size: 13px; font-weight: 650; min-height: 1.2em; }\n.admin-msg.ok { color: #86efac; } .admin-msg.err { color: #fca5a5; }\n.login-panel { max-width: 440px; margin: 40px auto 0; }\n.login-panel .card { padding: 22px; }\n.login-panel h1 { margin: 0 0 5px; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }\n.login-panel p { margin: 0 0 14px; color: var(--muted); font-size: 13px; }\n.table-head { display: grid; grid-template-columns: 1.1fr 1.3fr 1fr 80px 110px 90px; gap: 8px; padding: 0 6px 6px; font-size: 11px; font-weight: 800; color: var(--dim); text-transform: uppercase; letter-spacing: 0.03em; }\n.link-table-row { display: grid; grid-template-columns: 1.1fr 1.3fr 1fr 80px 110px 90px; gap: 8px; align-items: center; padding: 9px 6px; border-top: 1px solid var(--border); font-size: 12.5px; color: #c7d4ea; }\n.link-table-row .code { font-family: var(--mono); font-weight: 700; color: #9db7ff; word-break: break-all; }\n.link-table-row .ellip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.link-table-row .num { font-variant-numeric: tabular-nums; text-align: right; }\n.link-table-row .actions { display: flex; justify-content: flex-end; gap: 5px; }\n.pill { display: inline-flex; align-items: center; font-size: 11px; font-weight: 750; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }\n.pill.ok { background: var(--ok-soft); color: #86efac; }\n.pill.warn { background: var(--warn-soft); color: #fcd34d; }\n.pill.bad { background: var(--bad-soft); color: #fca5a5; }\n.pill.info { background: rgba(56, 189, 248, 0.13); color: #7dd3fc; }\n.pill.neutral { background: rgba(148, 163, 184, 0.12); color: var(--muted); }\n\n/* ---------- Responsive ---------- */\n@media (max-width: 900px) {\n  .features-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .official-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }\n  .table-head { display: none; }\n  .link-table-row { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; padding: 10px 2px; }\n  .link-table-row > div:nth-child(2), .link-table-row > div:nth-child(3), .link-table-row > div:nth-child(4) { grid-column: 1; }\n  .link-table-row > .actions { grid-column: 2; grid-row: 1 / span 4; align-self: start; }\n}\n\n@media (max-width: 760px) {\n  .wrap { padding: 0 14px; }\n  .topbar-inner { height: auto; min-height: 56px; padding: 8px 0 7px; flex-wrap: wrap; gap: 7px 10px; }\n  .brand-mark { width: 34px; height: 34px; border-radius: 10px; }\n  .brand-text strong { font-size: 15px; }\n  .brand-sub { font-size: 10.5px; }\n  .topnav { width: 100%; justify-content: space-between; gap: 6px; }\n  .topnav-link { display: none; }\n  .auth-area { min-width: 0; }\n  #loginBtn { padding: 7px 10px; font-size: 12px; }\n  .account-chip { max-width: 186px; }\n  .account-chip .acc-email { max-width: 118px; }\n  .lang-switch button { padding: 6px 9px; }\n  main { padding: 14px 0 28px; }\n  .hero { padding: 18px 16px 16px; border-radius: 16px; }\n  .hero-main { gap: 13px; }\n  .hero-mark { width: 46px; height: 46px; border-radius: 13px; }\n  .hero-copy h1 { font-size: 22px; }\n  .hero-sub { font-size: 12.5px; }\n  .hero-stats { grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }\n  .stat { padding: 10px 11px; }\n  .stat-label { font-size: 11px; }\n  .stat strong { font-size: 18px; }\n\n  .section { margin-top: 22px; }\n  .section-head h2 { font-size: 16px; }\n\n  .shorten-card { padding: 16px 14px 15px; border-radius: 16px; }\n  .url-input-wrap { height: 48px; flex-basis: 100%; }\n  .shorten-submit { width: 100%; height: 46px; }\n  .opts-grid { grid-template-columns: 1fr 1fr; gap: 9px; }\n  .opts-grid .field.slug-field { grid-column: 1 / -1; }\n\n  .result-card { padding: 15px 14px; }\n  .result-grid { grid-template-columns: 1fr; gap: 13px; }\n  .qr-box { width: 132px; height: 132px; margin: 0 auto; }\n  .qr-col { display: flex; flex-direction: column; align-items: center; }\n  .result-stats { grid-template-columns: 1fr 1fr; }\n  .result-actions .btn { flex: 1 1 auto; }\n\n  .features-grid { grid-template-columns: 1fr 1fr; gap: 8px; }\n  .feature-card { padding: 13px 12px; }\n  .official-grid { grid-template-columns: 1fr 1fr; gap: 8px; }\n  .official-card { padding: 11px 11px 9px; }\n  .mylink-row { grid-template-columns: 1fr; gap: 8px; padding: 12px 14px; }\n  .mylink-actions { justify-content: flex-start; }\n  .mylinks-head { padding: 12px 14px; }\n\n  .empty-line { padding: 15px 14px; }\n  .footer-inner { flex-direction: column; align-items: flex-start; gap: 10px; }\n  .admin-stats { grid-template-columns: 1fr 1fr; }\n  .form-grid { grid-template-columns: 1fr; }\n  .topnav { gap: 5px; }\n  .topnav-link.opt { display: none; }\n}\n\n@media (max-width: 380px) {\n  .official-grid { grid-template-columns: 1fr; }\n  .features-grid { grid-template-columns: 1fr; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  * { animation: none !important; transition: none !important; scroll-behavior: auto !important; }\n}\n", "/terms.html": "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>이용약관 · OpenCard Go</title>\n<meta name=\"description\" content=\"OpenCard Go(go.opencard.uk) 서비스 이용약관 — URL 단축, 만료·삭제, 금지 행위, OpenCard One 계정, 면책 및 준거법 안내 (KO/EN).\">\n<meta name=\"robots\" content=\"index, follow\">\n<link rel=\"canonical\" href=\"https://go.opencard.uk/terms\">\n<link rel=\"alternate\" hreflang=\"ko\" href=\"https://go.opencard.uk/terms\">\n<link rel=\"alternate\" hreflang=\"en\" href=\"https://go.opencard.uk/terms?lang=en\">\n<meta property=\"og:title\" content=\"이용약관 · OpenCard Go\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:url\" content=\"https://go.opencard.uk/terms\">\n<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n<link rel=\"stylesheet\" href=\"/styles.css\">\n</head>\n<body data-title-ko=\"이용약관 · OpenCard Go\" data-title-en=\"Terms of Service · OpenCard Go\">\n<header class=\"topbar\">\n  <div class=\"wrap topbar-inner\">\n    <a class=\"brand\" href=\"/\" aria-label=\"OpenCard Go\">\n      <span class=\"brand-mark\" aria-hidden=\"true\">\n        <svg width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.63\"/><path d=\"M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.55-1.55\"/></svg>\n      </span>\n      <span class=\"brand-text\">\n        <strong>OpenCard Go</strong>\n        <span class=\"brand-sub\" data-lang-label=\"brandSub\">짧은 링크 서비스</span>\n      </span>\n    </a>\n    <nav class=\"topnav\" aria-label=\"Main\">\n      <a class=\"topnav-link\" href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\" data-lang-label=\"navHome\">OpenCard 홈</a>\n      <div class=\"lang-switch\" role=\"group\" aria-label=\"Language / 언어\">\n        <button type=\"button\" data-lang=\"ko\" aria-pressed=\"true\">KO</button>\n        <button type=\"button\" data-lang=\"en\" aria-pressed=\"false\">EN</button>\n      </div>\n    </nav>\n  </div>\n</header>\n\n<div class=\"legal-wrap\">\n  <a class=\"legal-back\" href=\"/\" data-lang-label=\"back\">← OpenCard Go로 돌아가기</a>\n\n  <div data-lang-block=\"ko\">\n    <div class=\"legal-box\">\n      <h1>이용약관</h1>\n      <p class=\"legal-meta\">시행일: 2026년 12월 22일 · 서비스: OpenCard Go (go.opencard.uk)</p>\n\n      <h2>제1조 (목적 및 정의)</h2>\n      <p>본 약관은 OpenCard(이하 \"운영자\")가 제공하는 무료 단축 URL 서비스 <b>OpenCard Go</b>(<a href=\"https://go.opencard.uk/\">go.opencard.uk</a>, 이하 \"서비스\")의 이용 조건과 절차, 이용자와 운영자의 권리·의무 및 책임 사항을 정합니다.</p>\n      <ul>\n        <li>\"단축 링크\"란 이용자가 입력한 원본 URL에 연결되는 <code>go.opencard.uk/코드</code> 형식의 주소를 말합니다.</li>\n        <li>\"공식 단축 링크\"란 운영자가 OpenCard 서비스 안내를 위해 등록·관리하는 예약된 단축 링크를 말합니다.</li>\n        <li>\"OpenCard One\"이란 OpenCard의 통합 계정 서비스(<a href=\"https://account.opencard.uk/\">account.opencard.uk</a>)를 말합니다.</li>\n      </ul>\n\n      <h2>제2조 (서비스 내용)</h2>\n      <p>서비스는 회원가입 없이도 누구나 무료로 URL을 단축할 수 있으며, 다음 기능을 제공합니다. 세부 기능은 운영 개선을 위해 변경될 수 있습니다.</p>\n      <ul>\n        <li>긴 URL의 단축(자동 코드 생성 또는 커스텀 슬러그)</li>\n        <li>만료 기간 설정(1일, 7일, 30일 또는 만료 없음) 및 301/302 리다이렉트 선택</li>\n        <li>클릭 수·최근 접속 시각 통계, QR 코드(SVG) 생성·다운로드</li>\n        <li>OpenCard One 로그인 시 계정별 단축 링크 목록·관리(비로그인 시 브라우저에 저장된 관리 토큰으로 관리)</li>\n      </ul>\n\n      <h2>제3조 (이용자의 의무 및 금지 행위)</h2>\n      <p>이용자는 다음 각호의 목적이나 방법으로 서비스를 이용할 수 없습니다.</p>\n      <ul>\n        <li>http:// 또는 https:// 이외의 프로토콜(예: <code>javascript:</code>, <code>data:</code>, <code>file:</code>) 또는 아이디·비밀번호가 포함된 URL을 단축하는 행위</li>\n        <li>피싱, 악성코드 배포, 사기, 스팸, 불법 콘텐츠 유포 또는 타인을 기망할 목적의 링크 생성</li>\n        <li>유명 브랜드·기관의 공식 도메인을 사칭하거나 퓨니코드(유니코드) 도메인으로 위장하는 행위</li>\n        <li>운영자의 내부·사설 네트워크 주소, <code>go.opencard.uk</code>로 되돌아오는 순환 링크 또는 서비스의 안정적 운영을 방해하는 대량 요청</li>\n        <li>예약어(<code>api</code>, <code>admin</code>, <code>terms</code>, <code>privacy</code>, <code>robots.txt</code>, <code>sitemap.xml</code> 등)나 공식 단축 링크를 무단으로 사용·변경·삭제하는 행위</li>\n        <li>관련 법령, 공공질서 및 미풍양속에 위반되는 행위</li>\n      </ul>\n      <p>운영자는 위 금지 행위가 의심되거나 신고된 링크를 사전 통지 없이 차단·삭제하거나 도메인을 차단 목록에 등록할 수 있습니다.</p>\n\n      <h2>제4조 (링크의 만료·삭제 및 서비스 가용성)</h2>\n      <ul>\n        <li>만료 기간이 설정된 단축 링크는 만료 시각이 지나면 자동으로 연결이 중단(HTTP 410)되고 정리될 수 있습니다.</li>\n        <li>이용자는 언제든지 직접 만든 링크를 삭제할 수 있으며, 삭제된 링크와 클릭 통계는 복구할 수 없습니다.</li>\n        <li>서비스는 Cloudflare의 서버리스 인프라(Workers·KV)를 이용해 제공되며, 운영자는 시스템 점검·장애·보안 사유 등으로 사전 통지 없이 일시 중단되거나 링크가 삭제될 수 있음을 안내합니다.</li>\n        <li>운영자는 단축 링크의 영구 보존이나 백업을 보장하지 않으며, 장기간 보존이 필요한 링크는 별도 수단으로 원본 URL을 보관하시기 바랍니다.</li>\n      </ul>\n\n      <h2>제5조 (OpenCard One 계정)</h2>\n      <p>이용자가 OpenCard One으로 로그인하면 단축 링크가 해당 계정에 귀속되어 여러 기기에서 목록·통계 확인 및 삭제를 할 수 있습니다. 로그인 정보의 관리 책임은 이용자에게 있으며, 계정의 무단 사용을 발견한 경우 즉시 운영자에게 알려 주시기 바랍니다.</p>\n\n      <h2>제6조 (제3자 사이트 및 콘텐츠)</h2>\n      <p>단축 링크는 제3자의 외부 웹사이트로 연결될 수 있습니다. 단축 링크가 연결하는 외부 사이트의 콘텐츠·서비스·약관·개인정보 처리에 대한 책임은 해당 사이트와 링크를 생성한 이용자에게 있으며, 운영자는 외부 사이트의 내용을 보증하거나 통제하지 않습니다.</p>\n\n      <h2>제7조 (책임의 제한)</h2>\n      <p>서비스는 \"있는 그대로(as is)\" 제공됩니다. 운영자는 천재지변, 통신 장애, 제3자(Cloudflare·OpenCard One 등)의 장애, 이용자의 귀책 사유로 인한 손해, 단축 링크의 만료·삭제·가용성 중단으로 발생한 직접·간접 손해에 대하여 관련 법령이 허용하는 범위에서 책임을 지지 않습니다.</p>\n\n      <h2>제8조 (약관의 변경)</h2>\n      <p>운영자는 필요한 경우 본 약관을 변경할 수 있으며, 변경된 약관은 서비스 화면에 게시한 날로부터 효력이 발생합니다. 변경 후에도 서비스를 계속 이용하는 경우 변경 약관에 동의한 것으로 봅니다.</p>\n\n      <h2>제9조 (준거법 및 문의)</h2>\n      <p>본 약관은 대한민국 법령에 따라 해석되며, 서비스 이용과 관련한 문의는 <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>로 연락해 주시기 바랍니다.</p>\n    </div>\n  </div>\n\n  <div data-lang-block=\"en\" class=\"hidden\">\n    <div class=\"legal-box\">\n      <h1>Terms of Service</h1>\n      <p class=\"legal-meta\">Effective: December 22, 2026 · Service: OpenCard Go (go.opencard.uk)</p>\n\n      <h2>1. Purpose and definitions</h2>\n      <p>These terms govern your use of <b>OpenCard Go</b> (<a href=\"https://go.opencard.uk/\">go.opencard.uk</a>, the \"Service\"), a free URL shortening service operated by OpenCard (the \"Operator\").</p>\n      <ul>\n        <li>\"Short link\" means an address in the form <code>go.opencard.uk/code</code> that redirects to the original URL entered by the user.</li>\n        <li>\"Official shortcut\" means a reserved short link registered and managed by the Operator for OpenCard services.</li>\n        <li>\"OpenCard One\" means OpenCard's unified account service at <a href=\"https://account.opencard.uk/\">account.opencard.uk</a>.</li>\n      </ul>\n\n      <h2>2. The Service</h2>\n      <p>Anyone can shorten URLs for free without creating an account. The Service provides the following features, which may change as the Service evolves:</p>\n      <ul>\n        <li>Shortening long URLs with auto-generated codes or custom slugs</li>\n        <li>Optional expiry (1 day, 7 days, 30 days or never) and 301/302 redirect selection</li>\n        <li>Click count and last-access time statistics, and locally generated QR codes (SVG)</li>\n        <li>Sign-in with OpenCard One to keep and manage your links on your account (without sign-in, links stay manageable through a manage token stored in your browser)</li>\n      </ul>\n\n      <h2>3. Acceptable use</h2>\n      <p>You may not use the Service to:</p>\n      <ul>\n        <li>shorten URLs using protocols other than http:// or https:// (e.g. <code>javascript:</code>, <code>data:</code>, <code>file:</code>) or URLs containing a username or password;</li>\n        <li>create links for phishing, malware distribution, fraud, spam, illegal content, or deceiving others;</li>\n        <li>impersonate well-known brands or organizations or disguise domains using punycode (internationalized domains);</li>\n        <li>target private or internal network addresses, create loops back to <code>go.opencard.uk</code>, or send abusive volumes of requests that disrupt the Service;</li>\n        <li>use, modify or delete reserved words (<code>api</code>, <code>admin</code>, <code>terms</code>, <code>privacy</code>, <code>robots.txt</code>, <code>sitemap.xml</code>, etc.) or official shortcuts without authorization;</li>\n        <li>violate applicable laws or public order.</li>\n      </ul>\n      <p>The Operator may block or delete suspected or reported links and add domains to the blocklist without prior notice.</p>\n\n      <h2>4. Expiry, deletion and availability</h2>\n      <ul>\n        <li>Links with an expiry stop redirecting (HTTP 410) once expired and may be cleaned up automatically.</li>\n        <li>You may delete links you created at any time. Deleted links and their click statistics cannot be recovered.</li>\n        <li>The Service runs on Cloudflare's serverless infrastructure (Workers and KV). The Operator may suspend the Service or remove links without notice for maintenance, incidents or security reasons.</li>\n        <li>The Operator does not guarantee permanent retention or backups of short links. Keep the original URL by other means if you need long-term retention.</li>\n      </ul>\n\n      <h2>5. OpenCard One accounts</h2>\n      <p>When you sign in with OpenCard One, your short links are associated with that account so you can view, manage and delete them across devices. You are responsible for safeguarding your account and should notify the Operator of any unauthorized use.</p>\n\n      <h2>6. Third-party sites and content</h2>\n      <p>Short links may redirect to third-party websites. Responsibility for those sites' content, services, terms and privacy practices rests with the site and the user who created the link. The Operator does not endorse or control external sites.</p>\n\n      <h2>7. Limitation of liability</h2>\n      <p>The Service is provided \"as is\". To the fullest extent permitted by law, the Operator is not liable for direct or indirect damages arising from natural events, network failures, failures of third parties (such as Cloudflare or OpenCard One), your own acts, or the expiry, deletion or unavailability of short links.</p>\n\n      <h2>8. Changes to these terms</h2>\n      <p>The Operator may update these terms by posting them on the Service. Continued use after a change constitutes acceptance of the updated terms.</p>\n\n      <h2>9. Governing law and contact</h2>\n      <p>These terms are governed by the laws of the Republic of Korea. For questions about the Service, contact <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>.</p>\n    </div>\n  </div>\n</div>\n\n<footer>\n  <div class=\"wrap footer-inner\">\n    <nav class=\"footer-links\" aria-label=\"Footer\">\n      <a href=\"https://www.opencard.uk\" target=\"_blank\" rel=\"noopener\">www.opencard.uk</a>\n      <a href=\"https://account.opencard.uk\" target=\"_blank\" rel=\"noopener\">OpenCard One</a>\n      <a href=\"/terms\">이용약관 · Terms</a>\n      <a href=\"/privacy\">개인정보처리방침 · Privacy</a>\n      <a href=\"mailto:cloud@opencard.uk\">cloud@opencard.uk</a>\n    </nav>\n    <span class=\"footer-copy\">© 2026 OpenCard · go.opencard.uk</span>\n  </div>\n</footer>\n<script src=\"/legal.js\"></script>\n<script src=\"/maint.js\" defer></script>\n</body>\n</html>\n"};
/*
 * Pure JavaScript QR Code generator — no external dependencies.
 * Byte mode, error correction level M, versions 1–10 (up to 213 UTF-8 bytes).
 * Follows ISO/IEC 18004: finder/timing/alignment patterns, Reed–Solomon ECC,
 * BCH format & version information, and all 8 data masks with penalty scoring.
 *
 * Exposes: qrBuild(text) -> boolean matrix | null, qrSvg(text, opts) -> SVG string | null
 */

const QR_ECC_M = {
  1:  { ec: 10, blocks: [[1, 16]] },
  2:  { ec: 16, blocks: [[1, 28]] },
  3:  { ec: 26, blocks: [[1, 44]] },
  4:  { ec: 18, blocks: [[2, 32]] },
  5:  { ec: 24, blocks: [[2, 43]] },
  6:  { ec: 16, blocks: [[4, 27]] },
  7:  { ec: 18, blocks: [[4, 31]] },
  8:  { ec: 22, blocks: [[2, 38], [2, 39]] },
  9:  { ec: 22, blocks: [[3, 36], [2, 37]] },
  10: { ec: 26, blocks: [[4, 43], [1, 44]] },
};

const QR_ALIGN = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
  6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};

function qrGetBit(x, i) {
  return ((x >>> i) & 1) !== 0;
}

function qrRsMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function qrRsDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = qrRsMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = qrRsMul(root, 2);
  }
  return result;
}

function qrRsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    for (let i = 0; i < divisor.length; i++) result[i] ^= qrRsMul(divisor[i], factor);
  }
  return result;
}

function qrDataCodewordCount(version) {
  let n = 0;
  for (const [count, cw] of QR_ECC_M[version].blocks) n += count * cw;
  return n;
}

function qrChooseVersion(byteLen) {
  for (let v = 1; v <= 10; v++) {
    const cci = v <= 9 ? 8 : 16;
    if (4 + cci + byteLen * 8 <= qrDataCodewordCount(v) * 8) return v;
  }
  return null;
}

function qrBuildDataCodewords(bytes, version) {
  const dataCw = qrDataCodewordCount(version);
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const capBits = dataCw * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    out.push(v);
  }
  const pad = [0xec, 0x11];
  let p = 0;
  while (out.length < dataCw) out.push(pad[p++ % 2]);
  return out;
}

function qrBuildCodewords(bytes, version) {
  const info = QR_ECC_M[version];
  const data = qrBuildDataCodewords(bytes, version);
  const blocks = [];
  let offset = 0;
  let maxDataLen = 0;
  for (const [count, cw] of info.blocks) {
    for (let i = 0; i < count; i++) {
      const d = data.slice(offset, offset + cw);
      offset += cw;
      blocks.push({ data: d, ecc: qrRsRemainder(d, qrRsDivisor(info.ec)) });
      if (cw > maxDataLen) maxDataLen = cw;
    }
  }
  const out = [];
  for (let i = 0; i < maxDataLen; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < info.ec; i++) for (const b of blocks) out.push(b.ecc[i]);
  return out;
}

function qrMaskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}

function qrPenalty(m) {
  const n = m.length;
  let score = 0;
  // Rule 1: runs of 5+ same-colour modules in a row/column.
  for (let y = 0; y < n; y++) {
    let run = 1;
    for (let x = 1; x < n; x++) {
      if (m[y][x] === m[y][x - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
      else run = 1;
    }
  }
  for (let x = 0; x < n; x++) {
    let run = 1;
    for (let y = 1; y < n; y++) {
      if (m[y][x] === m[y - 1][x]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
      else run = 1;
    }
  }
  // Rule 2: 2x2 blocks of the same colour.
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
    }
  }
  // Rule 3: finder-like 1:1:3:1:1 patterns with 4 light modules on either side.
  const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  const matches = (get, base) => {
    let a = true, b = true;
    for (let i = 0; i < 11; i++) {
      const v = get(base + i);
      if (v !== p1[i]) a = false;
      if (v !== p2[i]) b = false;
    }
    return (a ? 1 : 0) + (b ? 1 : 0);
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x <= n - 11; x++) score += 40 * matches((i) => m[y][i], x);
  }
  for (let x = 0; x < n; x++) {
    for (let y = 0; y <= n - 11; y++) score += 40 * matches((i) => m[i][x], y);
  }
  // Rule 4: dark/light balance.
  let dark = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) dark += m[y][x];
  const total = n * n;
  const k = Math.floor(Math.abs(dark * 100 / total - 50) / 5);
  score += k * 10;
  return score;
}

function qrBuild(text) {
  const bytes = new TextEncoder().encode(String(text));
  const version = qrChooseVersion(bytes.length);
  if (!version) return null;
  const size = version * 4 + 17;
  const codewords = qrBuildCodewords(bytes, version);
  const base = Array.from({ length: size }, () => new Array(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunc = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    base[y][x] = dark ? 1 : 0;
    isFunc[y][x] = true;
  };

  // Finder patterns (with separators).
  const finder = (cx, cy) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const inFinder = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        const dist = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        setFunc(x, y, inFinder && (dist === 3 || dist <= 1));
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);

  // Timing patterns.
  for (let i = 8; i < size - 8; i++) {
    setFunc(i, 6, i % 2 === 0);
    setFunc(6, i, i % 2 === 0);
  }

  // Alignment patterns.
  const pos = QR_ALIGN[version];
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
      const cx = pos[i], cy = pos[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // Format information (ECC level M = 0b00) — also reserves the format modules + dark module.
  const drawFormatBits = (mask) => {
    const data = mask; // (ECL_M << 3) | mask, ECL_M = 0
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) setFunc(8, i, qrGetBit(bits, i));
    setFunc(8, 7, qrGetBit(bits, 6));
    setFunc(8, 8, qrGetBit(bits, 7));
    setFunc(7, 8, qrGetBit(bits, 8));
    for (let i = 9; i < 15; i++) setFunc(14 - i, 8, qrGetBit(bits, i));
    for (let i = 0; i < 8; i++) setFunc(size - 1 - i, 8, qrGetBit(bits, i));
    for (let i = 8; i < 15; i++) setFunc(8, size - 15 + i, qrGetBit(bits, i));
    setFunc(8, size - 8, true);
  };
  drawFormatBits(0);

  // Version information (versions 7+).
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = qrGetBit(bits, i);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in zig-zag columns, skipping the vertical timing column.
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x] && bitIndex < codewords.length * 8) {
          base[y][x] = qrGetBit(codewords[bitIndex >>> 3], 7 - (bitIndex & 7)) ? 1 : 0;
          bitIndex++;
        }
      }
    }
  }

  // Choose the lowest-penalty mask.
  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map((row) => row.slice());
    const isF = isFunc.map((row) => row.slice());
    // Build a function-aware mask setter for format bits without mutating the shared isFunc.
    const drawFormat = (mk) => {
      const data = mk;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;
      const set = (x, y, dark) => { m[y][x] = dark ? 1 : 0; };
      for (let i = 0; i <= 5; i++) set(8, i, qrGetBit(bits, i));
      set(8, 7, qrGetBit(bits, 6));
      set(8, 8, qrGetBit(bits, 7));
      set(7, 8, qrGetBit(bits, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, qrGetBit(bits, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, qrGetBit(bits, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, qrGetBit(bits, i));
      set(8, size - 8, true);
    };
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isF[y][x] && qrMaskBit(mask, x, y)) m[y][x] ^= 1;
      }
    }
    drawFormat(mask);
    const sc = qrPenalty(m);
    if (sc < bestScore) { bestScore = sc; best = m; }
  }
  return best;
}

function qrSvg(text, opts) {
  opts = opts || {};
  const m = qrBuild(text);
  if (!m) return null;
  const n = m.length;
  const margin = opts.margin === undefined ? 4 : opts.margin;
  const total = n + margin * 2;
  const fg = opts.fg || "#000000";
  const bg = opts.bg || "#ffffff";
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (m[y][x]) d += "M" + (x + margin) + "," + (y + margin) + "h1v1h-1z";
    }
  }
  const px = opts.size || 512;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + total + ' ' + total +
    '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + total + '" height="' + total +
    '" fill="' + bg + '"/><path d="' + d + '" fill="' + fg + '"/></svg>';
}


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
