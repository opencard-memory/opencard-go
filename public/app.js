/* OpenCard Go — go.opencard.uk front-end */
(function () {
  'use strict';

  var LANG_KEY = 'oc_go_lang';
  var SESSION_KEY = 'oc_go_session';
  var PKCE_KEY = 'oc_go_pkce';
  var LOCAL_KEY = 'oc_go_links';
  var ONE_ISSUER = 'https://account.opencard.uk';
  var ONE_CLIENT_ID = 'opencard-go';
  var ONE_SCOPE = 'openid email profile';

  var I18N = {
    ko: {
      brandSub: '짧은 링크 서비스',
      navHome: 'OpenCard 홈',
      navStatus: '상태',
      loginOne: 'OpenCard One로 로그인',
      logout: '로그아웃',
      heroTitleA: '긴 주소를 ',
      heroTitleB: '짧은 한 줄로',
      heroSub: 'OpenCard Go는 OpenCard의 공식 단축 URL 서비스예요. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수와 QR 코드까지 한 번에 챙겨요.',
      statLinks: '만들어진 링크',
      statClicks: '누적 리다이렉트',
      statOfficial: '공식 단축 링크',
      statActive: '활성 링크',
      urlLabel: '긴 주소 (URL)',
      shortenBtn: '짧게 만들기',
      slugLabel: '커스텀 슬러그 (선택)',
      expiryLabel: '만료 기간',
      expNone: '만료 없음',
      exp1d: '1일',
      exp7d: '7일',
      exp30d: '30일',
      typeLabel: '리다이렉트',
      type302: '302 · 임시 이동 (통계 권장)',
      type301: '301 · 영구 이동',
      formHint: 'http://, https:// 주소만 단축할 수 있어요. 피싱·악성 의심 도메인, 내부 네트워크 주소, go.opencard.uk로 돌아오는 주소는 차단돼요.',
      resultReady: '단축 링크가 만들어졌어요',
      resultCopy: '복사',
      resultOpen: '열기',
      resultQr: 'QR 코드 SVG 다운로드',
      resultClicks: '클릭 수',
      resultLast: '최근 접속',
      resultNever: '아직 없음',
      resultDelete: '삭제',
      resultType: '리다이렉트',
      targetLabel: '연결된 주소',
      qrCaption: '스캔하면 열려요',
      resultAnon: '이 브라우저에 관리 토큰이 저장됐어요. 로그인 없이도 아래 ‘내 단축 링크’에서 통계 확인·삭제가 가능해요. OpenCard One으로 로그인하면 어느 기기에서든 관리할 수 있어요.',
      resultOwned: 'OpenCard One 계정에 저장됐어요. 어느 기기에서든 ‘내 단축 링크’에서 관리할 수 있어요.',
      featuresTitle: '왜 OpenCard Go?',
      feat1t: '짧고 기억하기 쉬운 주소',
      feat1d: '긴 URL을 go.opencard.uk/코드로 줄여요. 커스텀 슬러그로 브랜드·이벤트 주소도 만들 수 있어요.',
      feat2t: '외부 의존 없는 QR 코드',
      feat2d: '모든 단축 링크의 QR 코드를 서버에서 SVG로 바로 만들어 다운로드할 수 있어요.',
      feat3t: '클릭 수·최근 접속 통계',
      feat3d: '리다이렉트 횟수와 최근 접속 시각을 기록하고, OpenCard One으로 로그인해 내 링크를 관리해요.',
      feat4t: '피싱·악성 링크 차단',
      feat4d: 'http/https만 허용하고 내부 주소·자기 자신 루프·퓨니코드·브랜드 사칭 도메인을 검증 단계에서 걸러요.',
      officialTitle: '공식 단축 링크',
      officialSub: 'OpenCard 서비스를 한 번에 여는 공식 주소예요.',
      officialLoading: '불러오는 중…',
      officialOpen: '열기',
      officialCopy: '복사',
      officialEmpty: '등록된 공식 단축 링크가 없어요.',
      myTitle: '내 단축 링크',
      mySubAnon: '이 브라우저에서 만든 링크예요. OpenCard One으로 로그인하면 계정에 저장돼 어디서든 관리할 수 있어요.',
      mySubUser: 'OpenCard One 계정에 저장된 내 단축 링크예요.',
      myLoginHint: 'OpenCard One으로 로그인',
      myEmpty: '아직 만든 단축 링크가 없어요. 위에서 첫 링크를 만들어 보세요!',
      myLoading: '불러오는 중…',
      myCopy: '복사',
      myQr: 'QR',
      myDelete: '삭제',
      myOpen: '열기',
      refresh: '새로고침',
      myConfirmDelete: '이 단축 링크를 삭제할까요? 삭제하면 되돌릴 수 없어요.',
      myDeleted: '단축 링크를 삭제했어요.',
      myExpired: '만료됨',
      myClicks: '클릭',
      myLast: '최근 접속',
      myCreated: '생성',
      myExpires: '만료',
      myNoExpiry: '만료 없음',
      myBadgeAnon: '이 브라우저',
      myBadgeOne: 'OpenCard One',
      errEmptyUrl: '단축할 URL을 입력해 주세요.',
      errNetwork: '네트워크 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      errToken: '로그인 세션이 만료됐어요. 다시 로그인해 주세요.',
      loginSuccess: 'OpenCard One로 로그인했어요.',
      loginFail: 'OpenCard One 로그인에 실패했어요.',
      loginState: '로그인 상태가 올바르지 않아요. 다시 시도해 주세요.',
      loginCancel: 'OpenCard One 로그인을 취소했어요.',
      logoutDone: '로그아웃했어요.',
      copied: '복사했어요!',
      created: '단축 링크가 만들어졌어요!',
      footerTerms: '이용약관',
      footerPrivacy: '개인정보처리방침',
      title: 'OpenCard Go — 긴 주소를 한 줄로, go.opencard.uk',
      desc: 'OpenCard 공식 단축 URL 서비스. 긴 주소를 go.opencard.uk/코드로 줄이고, 클릭 수 통계와 QR 코드까지 무료로 만들고 관리하세요.',
      pageNotFound: '페이지를 찾을 수 없어요.',
      goHome: 'OpenCard Go 홈으로',
    },
    en: {
      brandSub: 'Short URL service',
      navHome: 'OpenCard Home',
      navStatus: 'Status',
      loginOne: 'Sign in with OpenCard One',
      logout: 'Sign out',
      heroTitleA: 'Long links, ',
      heroTitleB: 'one short line',
      heroSub: "OpenCard Go is OpenCard's official URL shortener. Turn long URLs into go.opencard.uk/code — with click stats and a QR code included.",
      statLinks: 'Links created',
      statClicks: 'Total redirects',
      statOfficial: 'Official shortcuts',
      statActive: 'Active links',
      urlLabel: 'Long URL',
      shortenBtn: 'Shorten',
      slugLabel: 'Custom slug (optional)',
      expiryLabel: 'Expires',
      expNone: 'Never',
      exp1d: '1 day',
      exp7d: '7 days',
      exp30d: '30 days',
      typeLabel: 'Redirect',
      type302: '302 · Temporary (recommended)',
      type301: '301 · Permanent',
      formHint: 'Only http:// and https:// URLs can be shortened. Suspected phishing/malware domains, private network addresses and links back to go.opencard.uk are blocked.',
      resultReady: 'Your short link is ready',
      resultCopy: 'Copy',
      resultOpen: 'Open',
      resultQr: 'Download QR SVG',
      resultClicks: 'Clicks',
      resultLast: 'Last visit',
      resultNever: 'No visits yet',
      resultDelete: 'Delete',
      resultType: 'Redirect',
      targetLabel: 'Destination',
      qrCaption: 'Scan to open',
      resultAnon: "A manage token was saved in this browser. You can view stats and delete it under 'My links' without signing in. Sign in with OpenCard One to manage it from any device.",
      resultOwned: "Saved to your OpenCard One account. Manage it any time under 'My links'.",
      featuresTitle: 'Why OpenCard Go?',
      feat1t: 'Short, memorable links',
      feat1d: 'Turn any long URL into go.opencard.uk/code, or pick a custom slug for campaigns.',
      feat2t: 'Built-in QR codes',
      feat2d: 'Every short link gets a QR code generated as SVG on the server — no third-party service.',
      feat3t: 'Click stats & last visit',
      feat3d: 'Tracks redirect count and last access time, with OpenCard One sign-in to manage your links.',
      feat4t: 'Phishing & abuse protection',
      feat4d: 'Only http/https is allowed; private hosts, self-loops, punycode and brand-impersonation domains are filtered out.',
      officialTitle: 'Official shortcuts',
      officialSub: 'Official one-tap links to OpenCard services.',
      officialLoading: 'Loading…',
      officialOpen: 'Open',
      officialCopy: 'Copy',
      officialEmpty: 'No official shortcuts yet.',
      myTitle: 'My links',
      mySubAnon: 'Links created in this browser. Sign in with OpenCard One to keep them on your account.',
      mySubUser: 'Short links saved to your OpenCard One account.',
      myLoginHint: 'Sign in with OpenCard One',
      myEmpty: 'No short links yet. Create your first one above!',
      myLoading: 'Loading…',
      myCopy: 'Copy',
      myQr: 'QR',
      myDelete: 'Delete',
      myOpen: 'Open',
      refresh: 'Refresh',
      myConfirmDelete: 'Delete this short link? This cannot be undone.',
      myDeleted: 'Short link deleted.',
      myExpired: 'Expired',
      myClicks: 'clicks',
      myLast: 'Last visit',
      myCreated: 'Created',
      myExpires: 'Expires',
      myNoExpiry: 'No expiry',
      myBadgeAnon: 'This browser',
      myBadgeOne: 'OpenCard One',
      errEmptyUrl: 'Enter a URL to shorten.',
      errNetwork: 'Network error. Please try again.',
      errToken: 'Your session expired. Please sign in again.',
      loginSuccess: 'Signed in with OpenCard One.',
      loginFail: 'OpenCard One sign-in failed.',
      loginState: 'Sign-in state was invalid. Please try again.',
      loginCancel: 'OpenCard One sign-in was cancelled.',
      logoutDone: 'Signed out.',
      copied: 'Copied!',
      created: 'Short link created!',
      footerTerms: 'Terms',
      footerPrivacy: 'Privacy',
      title: 'OpenCard Go — Short links by OpenCard',
      desc: 'Official OpenCard URL shortener. Turn long URLs into go.opencard.uk/code with click stats and QR codes.',
      pageNotFound: 'Page not found.',
      goHome: 'Go to OpenCard Go',
    },
  };

  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'ko' || q === 'en') return q;
      var s = localStorage.getItem(LANG_KEY);
      if (s === 'ko' || s === 'en') return s;
    } catch (e) { /* ignore */ }
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    return /^ko/i.test(langs[0] || '') ? 'ko' : 'en';
  }

  var lang = detectLang();

  function t(key, vars) {
    var dict = I18N[lang] || I18N.ko;
    var s = dict[key] !== undefined ? dict[key] : (I18N.ko[key] !== undefined ? I18N.ko[key] : key);
    if (vars) {
      Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    }
    return s;
  }

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function fmtTime(ms) {
    if (!ms) return '—';
    var d = new Date(Number(ms));
    if (isNaN(d.getTime())) return '—';
    var y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate(), hh = pad2(d.getHours()), mm = pad2(d.getMinutes());
    if (lang === 'en') {
      var mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return mons[d.getMonth()] + ' ' + da + ', ' + y + ' ' + hh + ':' + mm;
    }
    return y + '. ' + mo + '. ' + da + '. ' + hh + ':' + mm;
  }

  function fmtNum(n) {
    var v = Number(n) || 0;
    try { return v.toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US'); } catch (e) { return String(v); }
  }

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(msg, kind) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast' + (kind ? ' ' + kind : ''); }, 3200);
  }

  /* ---------- Copy ---------- */
  function copyText(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  }

  /* ---------- Session (OpenCard One OAuth 2.0 + PKCE) ---------- */
  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
  }
  function setSession(s) {
    try {
      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }
  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }
  }

  function randomB64(bytes) {
    var rnd = crypto.getRandomValues(new Uint8Array(bytes));
    var bin = '';
    for (var i = 0; i < rnd.length; i++) bin += String.fromCharCode(rnd[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function redirectUri() { return location.origin + '/oauth/callback'; }

  function startOneLogin(returnTo) {
    if (!window.crypto || !crypto.subtle) {
      toast(t('loginFail'), 'err');
      return;
    }
    var verifier = randomB64(48);
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (digest) {
      var bin = '';
      var arr = new Uint8Array(digest);
      for (var i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
      var challenge = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
      var state = randomB64(18);
      try {
        sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier: verifier, state: state, returnTo: returnTo || '/', ts: Date.now() }));
      } catch (e) { /* ignore */ }
      var params = new URLSearchParams({
        response_type: 'code',
        client_id: ONE_CLIENT_ID,
        redirect_uri: redirectUri(),
        scope: ONE_SCOPE,
        state: state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      });
      location.href = ONE_ISSUER + '/oauth/authorize?' + params.toString();
    }).catch(function () { toast(t('loginFail'), 'err'); });
  }

  function exchangeToken(form) {
    return fetch(ONE_ISSUER + '/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: new URLSearchParams(form).toString(),
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok) {
          var msg = (data && (data.error_description || data.error)) || ('HTTP ' + res.status);
          var err = new Error(msg);
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function fetchUserInfo(accessToken) {
    return fetch(ONE_ISSUER + '/oauth/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
    }).then(function (res) {
      if (!res.ok) return null;
      return res.json().catch(function () { return null; });
    }).catch(function () { return null; });
  }

  function applyTokens(tokens, user) {
    var s = {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token || null,
      id_token: tokens.id_token || null,
      scope: tokens.scope || ONE_SCOPE,
      expires_at: Date.now() + (Number(tokens.expires_in) || 3600) * 1000,
      user: user || null,
    };
    setSession(s);
    return s;
  }

  function refreshSession() {
    var s = getSession();
    if (!s || !s.refresh_token) return Promise.resolve(null);
    return exchangeToken({
      grant_type: 'refresh_token',
      refresh_token: s.refresh_token,
      client_id: ONE_CLIENT_ID,
    }).then(function (tokens) {
      return applyTokens(tokens, s.user);
    }).catch(function () {
      clearSession();
      return null;
    });
  }

  function ensureSession() {
    var s = getSession();
    if (!s || !s.access_token) return Promise.resolve(null);
    var maybeRefresh = (s.expires_at && s.expires_at < Date.now() + 20000 && s.refresh_token) ? refreshSession() : Promise.resolve(s);
    return maybeRefresh.then(function (cur) {
      if (!cur) return null;
      return fetchUserInfo(cur.access_token).then(function (info) {
        if (!info || !info.sub) {
          if (cur.refresh_token) {
            return refreshSession().then(function (ns) {
              if (!ns) return null;
              return fetchUserInfo(ns.access_token).then(function (info2) {
                if (!info2 || !info2.sub) { clearSession(); return null; }
                ns.user = { sub: info2.sub, email: info2.email || '', name: info2.name || '', picture: info2.picture || '' };
                setSession(ns);
                return ns;
              });
            });
          }
          clearSession();
          return null;
        }
        cur.user = { sub: info.sub, email: info.email || '', name: info.name || '', picture: info.picture || '' };
        setSession(cur);
        return cur;
      });
    });
  }

  function oneApi(path, opts) {
    opts = opts || {};
    var s = getSession();
    var headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
    if (s && s.access_token) headers['Authorization'] = 'Bearer ' + s.access_token;
    if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.json !== undefined) init.body = JSON.stringify(opts.json);
    return fetch(path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401 && s && s.refresh_token && !opts._retried) {
          return refreshSession().then(function (ns) {
            if (!ns) return { ok: false, error: 'invalid_token', status: res.status };
            return oneApi(path, Object.assign({}, opts, { _retried: true }));
          });
        }
        data = data || {};
        data._status = res.status;
        return data;
      });
    });
  }

  function handleOAuthCallback() {
    var q = new URLSearchParams(location.search);
    var error = q.get('error');
    var code = q.get('code');
    var state = q.get('state');
    var pkce = null;
    try { pkce = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null'); } catch (e) { pkce = null; }
    var returnTo = (pkce && pkce.returnTo) || '/';
    try { history.replaceState({}, '', returnTo); } catch (e) { /* ignore */ }
    if (error) {
      sessionStorage.removeItem(PKCE_KEY);
      toast(error === 'access_denied' ? t('loginCancel') : (t('loginFail') + ' (' + error + ')'), 'err');
      return Promise.resolve();
    }
    if (!code || !pkce || pkce.state !== state) {
      toast(t('loginState'), 'err');
      return Promise.resolve();
    }
    return exchangeToken({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri(),
      client_id: ONE_CLIENT_ID,
      code_verifier: pkce.verifier,
    }).then(function (tokens) {
      return fetchUserInfo(tokens.access_token).then(function (info) {
        var user = info ? { sub: info.sub, email: info.email || '', name: info.name || '', picture: info.picture || '' } : null;
        applyTokens(tokens, user);
        try { sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }
        toast(t('loginSuccess'), 'ok');
      });
    }).catch(function (e) {
      toast(t('loginFail') + (e && e.message ? ' — ' + e.message : ''), 'err');
    });
  }

  /* ---------- Local (anonymous) links ---------- */
  function getLocalLinks() {
    try {
      var arr = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.code && x.manageToken; }) : [];
    } catch (e) { return []; }
  }
  function setLocalLinks(arr) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(arr.slice(0, 60))); } catch (e) { /* ignore */ }
  }
  function addLocalLink(code, manageToken) {
    var arr = getLocalLinks().filter(function (x) { return x.code !== code; });
    arr.unshift({ code: code, manageToken: manageToken, createdAt: Date.now() });
    setLocalLinks(arr);
  }
  function removeLocalLink(code) {
    setLocalLinks(getLocalLinks().filter(function (x) { return x.code !== code; }));
  }

  /* ---------- State ---------- */
  var state = {
    session: null,
    official: [],
    myLinks: [],
    currentResult: null,
  };

  /* ---------- Language ---------- */
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var dict = I18N[lang] || I18N.ko;
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    document.title = t('title');
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('desc'));
    var ogt = document.querySelector('meta[property="og:title"]');
    if (ogt) ogt.setAttribute('content', t('title'));
    var ogd = document.querySelector('meta[property="og:description"]');
    if (ogd) ogd.setAttribute('content', t('desc'));
    renderOfficial();
    renderMyLinks();
    updateAuthUI();
    var fm = $('formMsg');
    if (fm && fm.classList.contains('ok')) fm.textContent = t('created');
    if (state.currentResult) renderResultMeta();
  }

  /* ---------- Auth UI ---------- */
  function updateAuthUI() {
    var loginBtn = $('loginBtn');
    var accountChip = $('accountChip');
    var logoutBtn = $('logoutBtn');
    var myLoginBtn = $('myLoginBtn');
    var mySub = $('mySub');
    var myWho = $('myWho');
    var loggedIn = !!(state.session && state.session.user);
    if (loggedIn) {
      var u = state.session.user;
      if (loginBtn) loginBtn.classList.add('hidden');
      if (accountChip) accountChip.classList.remove('hidden');
      if (logoutBtn) logoutBtn.classList.remove('hidden');
      if (myLoginBtn) myLoginBtn.classList.add('hidden');
      var emailEl = $('accountEmail');
      if (emailEl) emailEl.textContent = u.email || u.name || 'OpenCard One';
      var avatar = $('accountAvatar');
      var initial = $('accountInitial');
      if (u.picture && avatar) {
        avatar.src = u.picture;
        avatar.classList.remove('hidden');
        if (initial) initial.classList.add('hidden');
      } else if (initial) {
        initial.textContent = (u.email || u.name || 'O').slice(0, 1).toUpperCase();
        initial.classList.remove('hidden');
        if (avatar) avatar.classList.add('hidden');
      }
      if (mySub) mySub.textContent = t('mySubUser');
      if (myWho) myWho.innerHTML = '<span class="account-avatar">' + esc((u.email || u.name || 'O').slice(0, 1).toUpperCase()) + '</span><span><b>' + esc(u.email || u.name || 'OpenCard One') + '</b> · OpenCard One</span>';
    } else {
      if (loginBtn) loginBtn.classList.remove('hidden');
      if (accountChip) accountChip.classList.add('hidden');
      if (logoutBtn) logoutBtn.classList.add('hidden');
      if (myLoginBtn) myLoginBtn.classList.remove('hidden');
      if (mySub) mySub.textContent = t('mySubAnon');
      if (myWho) myWho.innerHTML = '';
    }
  }

  /* ---------- Stats ---------- */
  function loadStats() {
    return fetch('/api/stats').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok || !d.stats) return;
      var s = d.stats;
      if ($('statLinks')) $('statLinks').textContent = fmtNum(s.totalLinks);
      if ($('statClicks')) $('statClicks').textContent = fmtNum(s.totalClicks);
      if ($('statOfficial')) $('statOfficial').textContent = fmtNum(s.officialLinks);
      if ($('statActive')) $('statActive').textContent = fmtNum(s.activeLinks);
    }).catch(function () { /* ignore */ });
  }

  /* ---------- Official list ---------- */
  function loadOfficial() {
    return fetch('/api/official').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && Array.isArray(d.links)) {
        state.official = d.links;
        renderOfficial();
      }
    }).catch(function () { /* ignore */ });
  }

  function renderOfficial() {
    var box = $('officialList');
    if (!box) return;
    var list = state.official || [];
    if (!list.length) {
      box.innerHTML = '<div class="card empty-line" style="grid-column:1/-1">' + esc(t('officialEmpty')) + '</div>';
      return;
    }
    var html = '';
    list.forEach(function (l) {
      var title = lang === 'en' ? (l.titleEn || l.title || l.code) : (l.title || l.titleEn || l.code);
      var desc = lang === 'en' ? (l.descriptionEn || l.description || '') : (l.description || l.descriptionEn || '');
      html += '<div class="official-card" data-code="' + esc(l.code) + '">' +
        '<div class="official-code"><span>go.opencard.uk/' + esc(l.code) + '</span>' +
        '<button type="button" class="official-copy" data-copy-official="' + esc(l.code) + '" aria-label="' + esc(t('officialCopy')) + '">' + esc(t('officialCopy')) + '</button></div>' +
        '<a class="official-title" href="/' + esc(l.code) + '" target="_blank" rel="noopener">' + esc(title) + '</a>' +
        '<div class="official-desc">' + esc(desc) + '</div>' +
        '<div class="official-foot"><span>' + fmtNum(l.clicks) + ' ' + esc(t('myClicks')) + '</span>' +
        '<a href="/' + esc(l.code) + '" target="_blank" rel="noopener">' + esc(t('officialOpen')) + ' ↗</a></div>' +
        '</div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-copy-official]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.getAttribute('data-copy-official');
        copyText(location.origin + '/' + code).then(function (ok) {
          toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err');
        });
      });
    });
  }

  /* ---------- My links ---------- */
  function loadMyLinks() {
    var listEl = $('myLinksList');
    if (listEl) listEl.innerHTML = '<div class="empty-line">' + esc(t('myLoading')) + '</div>';
    if (state.session && state.session.user) {
      return oneApi('/api/links').then(function (d) {
        if (d && d.ok) {
          state.myLinks = d.links || [];
          renderMyLinks();
        } else if (d && d.error === 'invalid_token') {
          clearSession();
          state.session = null;
          state.myLinks = [];
          updateAuthUI();
          renderMyLinks();
        } else {
          state.myLinks = [];
          renderMyLinks();
        }
      }).catch(function () {
        if (listEl) listEl.innerHTML = '<div class="empty-line">' + esc(t('errNetwork')) + '</div>';
      });
    }
    var local = getLocalLinks();
    if (!local.length) {
      state.myLinks = [];
      renderMyLinks();
      return Promise.resolve();
    }
    return Promise.all(local.slice(0, 20).map(function (entry) {
      return fetch('/api/link/' + encodeURIComponent(entry.code), { headers: { 'X-Manage-Token': entry.manageToken } })
        .then(function (r) { return r.json().then(function (d) { return { entry: entry, status: r.status, data: d }; }).catch(function () { return { entry: entry, status: r.status, data: null }; }); })
        .catch(function () { return { entry: entry, status: 0, data: null }; });
    })).then(function (results) {
      var kept = [];
      var out = [];
      results.forEach(function (res) {
        if (res.status === 404) { removeLocalLink(res.entry.code); return; }
        kept.push(res.entry);
        if (res.data && res.data.ok && res.data.link) {
          out.push({ link: res.data.link, manageToken: res.entry.manageToken, anonymous: true });
        }
      });
      state.myLinks = out;
      renderMyLinks();
    });
  }

  function renderMyLinks() {
    var box = $('myLinksList');
    if (!box) return;
    var items = state.myLinks || [];
    if (!items.length) {
      box.innerHTML = '<div class="empty-line">' + esc(t('myEmpty')) + '</div>';
      return;
    }
    var loggedIn = !!(state.session && state.session.user);
    var html = '';
    items.forEach(function (it) {
      var l = it.link || it;
      var isAnon = !loggedIn && it.anonymous !== false;
      var expired = !!(l.expiresAt && l.expiresAt <= Date.now());
      var expiryChip = expired
        ? '<span class="chip bad">' + esc(t('myExpired')) + '</span>'
        : '<span class="chip">' + esc(t('myExpires')) + ': ' + esc(l.expiresAt ? fmtTime(l.expiresAt) : t('myNoExpiry')) + '</span>';
      html += '<div class="mylink-row" data-code="' + esc(l.code) + '">' +
        '<div class="mylink-main">' +
          '<div class="mylink-code"><a href="/' + esc(l.code) + '" target="_blank" rel="noopener">' + esc(l.shortUrl.replace(/^https?:\/\//, '')) + '</a>' +
            '<span class="chip">' + esc(isAnon ? t('myBadgeAnon') : t('myBadgeOne')) + '</span></div>' +
          '<div class="mylink-target" title="' + esc(l.target) + '">' + esc(l.target) + '</div>' +
        '</div>' +
        '<div class="mylink-stats">' +
          '<span><b>' + fmtNum(l.clicks) + '</b> ' + esc(t('myClicks')) + '</span>' +
          '<span>' + esc(t('myLast')) + ': <b>' + esc(l.lastClickAt ? fmtTime(l.lastClickAt) : t('resultNever')) + '</b></span>' +
          expiryChip +
        '</div>' +
        '<div class="mylink-actions">' +
          '<button type="button" class="mini-btn" data-copy-link="' + esc(l.shortUrl) + '">' + esc(t('myCopy')) + '</button>' +
          '<a class="mini-btn" href="/qr/' + esc(l.code) + '" target="_blank" rel="noopener">' + esc(t('myQr')) + '</a>' +
          '<button type="button" class="mini-btn danger" data-delete-code="' + esc(l.code) + '">' + esc(t('myDelete')) + '</button>' +
        '</div>' +
      '</div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-copy-link]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        copyText(btn.getAttribute('data-copy-link')).then(function (ok) { toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err'); });
      });
    });
    box.querySelectorAll('[data-delete-code]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.getAttribute('data-delete-code');
        deleteLinkByCode(code);
      });
    });
  }

  function deleteLinkByCode(code) {
    if (!window.confirm(t('myConfirmDelete'))) return;
    var loggedIn = !!(state.session && state.session.user);
    var local = getLocalLinks().find(function (x) { return x.code === code; });
    var headers = {};
    if (loggedIn) headers = {}; // oneApi adds bearer
    else if (local) headers['X-Manage-Token'] = local.manageToken;
    var p = loggedIn
      ? oneApi('/api/link/' + encodeURIComponent(code), { method: 'DELETE' })
      : fetch('/api/link/' + encodeURIComponent(code), { method: 'DELETE', headers: headers }).then(function (r) { return r.json().catch(function () { return {}; }); });
    p.then(function (d) {
      if (d && d.ok) {
        removeLocalLink(code);
        if (state.currentResult && (state.currentResult.code || (state.currentResult.link && state.currentResult.link.code)) === code) {
          state.currentResult = null;
          var rc = $('resultCard');
          if (rc) rc.classList.add('hidden');
        }
        toast(t('myDeleted'), 'ok');
        loadStats();
        loadMyLinks();
      } else if (d && d.error === 'invalid_token') {
        toast(t('errToken'), 'err');
        clearSession();
        state.session = null;
        updateAuthUI();
      } else {
        toast((d && (lang === 'en' ? d.messageEn : d.message)) || t('errNetwork'), 'err');
      }
    }).catch(function () { toast(t('errNetwork'), 'err'); });
  }

  /* ---------- Shorten form ---------- */
  function showFormMsg(msg, kind) {
    var el = $('formMsg');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'form-msg' + (kind ? ' ' + kind : '');
  }

  function renderResultMeta() {
    var r = state.currentResult;
    if (!r) return;
    var l = r.link;
    if ($('resultTypeChip')) $('resultTypeChip').textContent = t('resultType') + ': ' + l.redirectType;
    if ($('resultExpiryChip')) {
      $('resultExpiryChip').textContent = l.expiresAt ? (t('myExpires') + ': ' + fmtTime(l.expiresAt)) : t('myNoExpiry');
      $('resultExpiryChip').className = 'chip' + (l.expiresAt && l.expiresAt <= Date.now() ? ' bad' : '');
    }
    if ($('resultCreatedChip')) $('resultCreatedChip').textContent = t('myCreated') + ': ' + fmtTime(l.createdAt);
    if ($('resultClicks')) $('resultClicks').textContent = fmtNum(l.clicks);
    if ($('resultLast')) $('resultLast').textContent = l.lastClickAt ? fmtTime(l.lastClickAt) : t('resultNever');
    if ($('resultNote')) $('resultNote').textContent = r.anonymous ? t('resultAnon') : t('resultOwned');
  }

  function showResult(result) {
    state.currentResult = result;
    var l = result.link;
    var card = $('resultCard');
    if (!card) return;
    card.classList.remove('hidden');
    $('resultShort').innerHTML = '<a href="' + esc(l.shortUrl) + '" target="_blank" rel="noopener">' + esc(l.shortUrl.replace(/^https?:\/\//, '')) + '</a>';
    $('resultTarget').textContent = l.target;
    $('resultOpenBtn').href = l.shortUrl;
    $('resultQr').src = '/qr/' + encodeURIComponent(l.code) + '?t=' + Date.now();
    $('qrDownloadBtn').href = '/qr/' + encodeURIComponent(l.code) + '/download';
    renderResultMeta();
    try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* ignore */ }
  }

  function handleShorten(e) {
    if (e && e.preventDefault) e.preventDefault();
    var urlInput = $('urlInput');
    var rawUrl = urlInput ? urlInput.value.trim() : '';
    if (!rawUrl) {
      showFormMsg(t('errEmptyUrl'), 'err');
      if (urlInput) urlInput.focus();
      return;
    }
    showFormMsg('', '');
    var btn = $('shortenBtn');
    if (btn) { btn.disabled = true; btn.classList.add('loading'); }
    var payload = {
      url: rawUrl,
      slug: ($('slugInput') && $('slugInput').value.trim()) || undefined,
      expiresIn: ($('expirySelect') && $('expirySelect').value) || 'none',
      redirectType: Number(($('typeSelect') && $('typeSelect').value) || 302),
    };
    var headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    var s = getSession();
    if (s && s.access_token) headers['Authorization'] = 'Bearer ' + s.access_token;
    fetch('/api/shorten', { method: 'POST', headers: headers, body: JSON.stringify(payload) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { status: res.status, data: d }; }); })
      .then(function (r) {
        var d = r.data || {};
        if (r.status === 201 && d.ok) {
          if (d.anonymous) addLocalLink(d.link.code, d.manageToken);
          showResult({ link: d.link, manageToken: d.manageToken, anonymous: !!d.anonymous });
          showFormMsg(t('created'), 'ok');
          toast(t('created'), 'ok');
          if ($('urlInput')) $('urlInput').value = '';
          if ($('slugInput')) $('slugInput').value = '';
          loadStats();
          loadMyLinks();
        } else if (r.status === 401 && d.error === 'invalid_token') {
          clearSession();
          state.session = null;
          updateAuthUI();
          showFormMsg(t('errToken'), 'err');
        } else {
          var msg = lang === 'en' ? (d.messageEn || d.message) : (d.message || d.messageEn);
          showFormMsg(msg || t('errNetwork'), 'err');
        }
      })
      .catch(function () { showFormMsg(t('errNetwork'), 'err'); })
      .then(function () {
        if (btn) { btn.disabled = false; btn.classList.remove('loading'); }
      });
  }

  /* ---------- Boot ---------- */
  function init() {
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        var nl = b.getAttribute('data-lang');
        if (nl === lang) return;
        lang = nl;
        try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
        applyLang();
      });
    });

    var loginHandler = function () { startOneLogin('/'); };
    if ($('loginBtn')) $('loginBtn').addEventListener('click', loginHandler);
    if ($('myLoginBtn')) $('myLoginBtn').addEventListener('click', loginHandler);
    if ($('logoutBtn')) {
      $('logoutBtn').addEventListener('click', function () {
        clearSession();
        state.session = null;
        state.myLinks = [];
        updateAuthUI();
        renderMyLinks();
        toast(t('logoutDone'), 'ok');
      });
    }
    if ($('myRefreshBtn')) {
      $('myRefreshBtn').addEventListener('click', function () { loadStats(); loadMyLinks(); });
    }
    if ($('shortenForm')) $('shortenForm').addEventListener('submit', handleShorten);
    if ($('copyShortBtn')) {
      $('copyShortBtn').addEventListener('click', function () {
        if (!state.currentResult) return;
        copyText(state.currentResult.link.shortUrl).then(function (ok) { toast(ok ? t('copied') : t('errNetwork'), ok ? 'ok' : 'err'); });
      });
    }
    if ($('resultDeleteBtn')) {
      $('resultDeleteBtn').addEventListener('click', function () {
        if (state.currentResult) deleteLinkByCode(state.currentResult.code || state.currentResult.link.code);
      });
    }

    applyLang();

    var start = Promise.resolve();
    if (location.pathname === '/oauth/callback') {
      start = handleOAuthCallback();
    }
    start.then(function () {
      return ensureSession();
    }).then(function (sess) {
      state.session = sess;
      updateAuthUI();
      loadStats();
      loadOfficial();
      loadMyLinks();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
