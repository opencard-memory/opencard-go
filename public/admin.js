/* OpenCard Go — admin console (go.opencard.uk/admin) */
(function () {
  'use strict';

  var LANG_KEY = 'oc_go_lang';
  var ADMIN_KEY = 'oc_go_admin';

  var I18N = {
    ko: {
      adminSub: '관리자 콘솔',
      navService: '서비스로 돌아가기',
      loginTitle: '관리자 로그인',
      loginDesc: 'GO_ADMIN_TOKEN(볼트에 저장된 관리자 토큰)을 입력하세요. 토큰은 이 탭의 sessionStorage에만 보관됩니다.',
      tokenLabel: '관리자 토큰',
      loginBtn: '로그인',
      logoutBtn: '로그아웃',
      dashTitle: '관리자 콘솔',
      refreshBtn: '새로고침',
      stLinks: '전체 링크',
      stClicks: '누적 클릭',
      stOfficial: '공식 링크',
      stBlocked: '차단 도메인',
      officialTitle: '공식 단축 링크 관리',
      fCode: '슬러그 (go.opencard.uk/…)',
      fUrl: '연결할 URL',
      fTitle: '제목 (KO)',
      fTitleEn: '제목 (EN)',
      fDesc: '설명 (KO, 선택)',
      fDescEn: '설명 (EN, 선택)',
      fType: '리다이렉트',
      fSave: '저장',
      fReset: '초기화',
      allTitle: '전체 단축 링크',
      thCode: '코드',
      thTarget: '대상 도메인',
      thOwner: '소유자',
      thClicks: '클릭',
      thCreated: '생성',
      thActions: '작업',
      blockTitle: '차단 도메인 목록',
      blockAdd: '도메인 차단',
      toolsTitle: '도구',
      seedBtn: '공식 링크 시드 다시 적용',
      seedHint: 'OFFICIAL_SEED의 20개 공식 단축 링크를 다시 반영합니다. 기존 클릭 수는 유지됩니다.',
      searchPh: '코드·도메인·이메일 검색',
      blockPh: 'example.com',
      blockReasonPh: '사유 (선택)',
      ownerOfficial: '공식',
      ownerAnon: '익명',
      expired: '만료됨',
      active: '활성',
      edit: '수정',
      del: '삭제',
      copy: '복사',
      open: '열기',
      builtin: '기본 차단',
      noLinks: '표시할 링크가 없어요.',
      noBlocked: '추가로 차단된 도메인이 없어요.',
      tokenMissing: '관리자 토큰을 입력해 주세요.',
      tokenWrong: '토큰이 올바르지 않아요.',
      saved: '저장했어요.',
      deleted: '삭제했어요.',
      seeded: '공식 링크 시드를 다시 적용했어요.',
      confirmDelete: '이 링크를 삭제할까요?',
      confirmDeleteOfficial: '공식 단축 링크를 삭제할까요? (시드로 복구할 수 있어요)',
      confirmUnblock: '차단을 해제할까요?',
      copied: '복사했어요!',
      error: '오류가 발생했어요.',
      confirmDeleteBlock: '차단 목록에서 이 도메인을 제거할까요?',
    },
    en: {
      adminSub: 'Admin console',
      navService: 'Back to service',
      loginTitle: 'Admin sign-in',
      loginDesc: 'Enter GO_ADMIN_TOKEN (admin token stored in the vault). The token is kept only in this tab\'s sessionStorage.',
      tokenLabel: 'Admin token',
      loginBtn: 'Sign in',
      logoutBtn: 'Sign out',
      dashTitle: 'Admin console',
      refreshBtn: 'Refresh',
      stLinks: 'Total links',
      stClicks: 'Total clicks',
      stOfficial: 'Official links',
      stBlocked: 'Blocked domains',
      officialTitle: 'Official shortcuts',
      fCode: 'Slug (go.opencard.uk/…)',
      fUrl: 'Destination URL',
      fTitle: 'Title (KO)',
      fTitleEn: 'Title (EN)',
      fDesc: 'Description (KO, optional)',
      fDescEn: 'Description (EN, optional)',
      fType: 'Redirect',
      fSave: 'Save',
      fReset: 'Clear',
      allTitle: 'All short links',
      thCode: 'Code',
      thTarget: 'Target host',
      thOwner: 'Owner',
      thClicks: 'Clicks',
      thCreated: 'Created',
      thActions: 'Actions',
      blockTitle: 'Blocked domains',
      blockAdd: 'Block domain',
      toolsTitle: 'Tools',
      seedBtn: 'Re-apply official seed',
      seedHint: 'Re-applies the 20 official shortcuts from OFFICIAL_SEED. Existing click counts are preserved.',
      searchPh: 'Search code, host or email',
      blockPh: 'example.com',
      blockReasonPh: 'Reason (optional)',
      ownerOfficial: 'Official',
      ownerAnon: 'Anonymous',
      expired: 'Expired',
      active: 'Active',
      edit: 'Edit',
      del: 'Delete',
      copy: 'Copy',
      open: 'Open',
      builtin: 'Built-in',
      noLinks: 'No links to show.',
      noBlocked: 'No additional blocked domains.',
      tokenMissing: 'Enter the admin token.',
      tokenWrong: 'That token is not valid.',
      saved: 'Saved.',
      deleted: 'Deleted.',
      seeded: 'Official seed re-applied.',
      confirmDelete: 'Delete this link?',
      confirmDeleteOfficial: 'Delete this official shortcut? (You can restore it with the seed.)',
      confirmUnblock: 'Remove this domain from the blocklist?',
      copied: 'Copied!',
      error: 'Something went wrong.',
      confirmDeleteBlock: 'Remove this domain from the blocklist?',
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
  function t(key) {
    var d = I18N[lang] || I18N.ko;
    return d[key] !== undefined ? d[key] : (I18N.ko[key] !== undefined ? I18N.ko[key] : key);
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

  var toastTimer = null;
  function toast(msg, kind) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast' + (kind ? ' ' + kind : ''); }, 3000);
  }

  function getToken() {
    try { return sessionStorage.getItem(ADMIN_KEY) || ''; } catch (e) { return ''; }
  }
  function setToken(v) {
    try { if (v) sessionStorage.setItem(ADMIN_KEY, v); else sessionStorage.removeItem(ADMIN_KEY); } catch (e) { /* ignore */ }
  }

  function adminApi(path, opts) {
    opts = opts || {};
    var headers = { 'Accept': 'application/json', 'Authorization': 'Bearer ' + getToken() };
    if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.json !== undefined) init.body = JSON.stringify(opts.json);
    return fetch(path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) { d._status = res.status; return d; });
    });
  }

  var state = { overview: null, search: '' };

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var d = I18N[lang] || I18N.ko;
      if (d[key] !== undefined) el.textContent = d[key];
    });
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    document.title = (lang === 'en' ? 'Admin console' : '관리자 콘솔') + ' · OpenCard Go';
    if ($('linkSearch')) $('linkSearch').placeholder = t('searchPh');
    if ($('blockDomain')) $('blockDomain').placeholder = t('blockPh');
    if ($('blockReason')) $('blockReason').placeholder = t('blockReasonPh');
    renderAll();
  }

  function showMsg(id, msg, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'admin-msg' + (kind ? ' ' + kind : '');
  }

  function showLogin() {
    $('loginPanel').classList.remove('hidden');
    $('dashPanel').classList.add('hidden');
  }
  function showDash() {
    $('loginPanel').classList.add('hidden');
    $('dashPanel').classList.remove('hidden');
  }

  function loadOverview() {
    return adminApi('/api/admin/overview').then(function (d) {
      if (d._status === 401 || d.error === 'unauthorized') {
        setToken('');
        showLogin();
        showMsg('loginMsg', t('tokenWrong'), 'err');
        return;
      }
      if (!d.ok) { toast(d.message || t('error'), 'err'); return; }
      state.overview = d;
      showDash();
      renderAll();
    }).catch(function () { toast(t('error'), 'err'); });
  }

  function renderAll() {
    var ov = state.overview;
    if (!ov) return;
    $('adTotal').textContent = fmtNum(ov.stats.totalLinks);
    $('adClicks').textContent = fmtNum(ov.stats.totalClicks);
    $('adOfficial').textContent = fmtNum(ov.stats.officialLinks);
    $('adBlocked').textContent = fmtNum((ov.blocklist || []).length);
    renderOfficialAdmin(ov);
    renderAllLinks(ov);
    renderBlocklist(ov);
  }

  function renderOfficialAdmin(ov) {
    var box = $('officialAdminList');
    if (!box) return;
    var list = (ov.links || []).filter(function (l) { return l.official; });
    list.sort(function (a, b) { return (a.seedOrder == null ? 999 : a.seedOrder) - (b.seedOrder == null ? 999 : b.seedOrder) || a.code.localeCompare(b.code); });
    if (!list.length) { box.innerHTML = '<div class="empty-line">' + esc(t('noLinks')) + '</div>'; return; }
    var html = '';
    list.forEach(function (l) {
      html += '<div class="admin-item">' +
        '<div class="ai-head"><code>go.opencard.uk/' + esc(l.code) + '</code>' +
        '<span class="pill info">' + esc(t('ownerOfficial')) + '</span>' +
        '<span class="muted">' + esc((lang === 'en' ? l.titleEn : l.title) || l.title || '') + '</span>' +
        '<span class="spacer"></span>' +
        '<button type="button" class="mini-btn" data-off-edit="' + esc(l.code) + '">' + esc(t('edit')) + '</button>' +
        '<button type="button" class="mini-btn" data-off-copy="' + esc(l.code) + '">' + esc(t('copy')) + '</button>' +
        '<button type="button" class="mini-btn danger" data-off-del="' + esc(l.code) + '">' + esc(t('del')) + '</button></div>' +
        '<div class="ai-sub">→ ' + esc(l.targetHost || '') + ' · ' + fmtNum(l.clicks) + ' ' + (lang === 'en' ? 'clicks' : '클릭') + '</div></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-off-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-off-edit');
        var item = state.overview.links.find(function (l) { return l.code === code; });
        if (!item) return;
        $('offCode').value = item.code;
        $('offUrl').value = 'https://' + (item.targetHost || '');
        $('offTitle').value = item.title || '';
        $('offTitleEn').value = item.titleEn || '';
        $('offDesc').value = '';
        $('offDescEn').value = '';
        $('offCode').focus();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    box.querySelectorAll('[data-off-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-off-copy');
        navigator.clipboard && navigator.clipboard.writeText(location.origin + '/' + code).then(function () { toast(t('copied'), 'ok'); }).catch(function () {});
      });
    });
    box.querySelectorAll('[data-off-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-off-del');
        if (!window.confirm(t('confirmDeleteOfficial'))) return;
        adminApi('/api/admin/link/' + encodeURIComponent(code), { method: 'DELETE' }).then(function (d) {
          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');
        });
      });
    });
  }

  function renderAllLinks(ov) {
    var box = $('allLinksList');
    if (!box) return;
    var q = (state.search || '').trim().toLowerCase();
    var list = (ov.links || []).filter(function (l) {
      if (!q) return true;
      return (l.code || '').toLowerCase().includes(q) || (l.targetHost || '').toLowerCase().includes(q) || (l.ownerEmail || '').toLowerCase().includes(q);
    });
    $('linkCount').textContent = fmtNum(list.length) + ' / ' + fmtNum((ov.links || []).length);
    if (!list.length) { box.innerHTML = '<div class="empty-line">' + esc(t('noLinks')) + '</div>'; return; }
    var html = '';
    list.forEach(function (l) {
      var owner = l.official ? '<span class="pill info">' + esc(t('ownerOfficial')) + '</span>' : (l.ownerEmail ? esc(l.ownerEmail) : '<span class="pill neutral">' + esc(t('ownerAnon')) + '</span>');
      var when = l.expiresAt && l.expiresAt <= Date.now() ? '<span class="pill bad">' + esc(t('expired')) + '</span>' : '<span class="pill ok">' + esc(t('active')) + '</span>';
      html += '<div class="link-table-row">' +
        '<div class="code">/' + esc(l.code) + '</div>' +
        '<div class="ellip" title="' + esc(l.targetHost || '') + '">' + esc(l.targetHost || '') + '</div>' +
        '<div class="ellip">' + owner + ' ' + when + '</div>' +
        '<div class="num">' + fmtNum(l.clicks) + '</div>' +
        '<div>' + esc(fmtTime(l.createdAt)) + '</div>' +
        '<div class="actions"><a class="mini-btn" href="/' + esc(l.code) + '" target="_blank" rel="noopener">' + esc(t('open')) + '</a>' +
        '<button type="button" class="mini-btn danger" data-del-code="' + esc(l.code) + '">' + esc(t('del')) + '</button></div></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-del-code]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-del-code');
        if (!window.confirm(t('confirmDelete'))) return;
        adminApi('/api/admin/link/' + encodeURIComponent(code), { method: 'DELETE' }).then(function (d) {
          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');
        });
      });
    });
  }

  function renderBlocklist(ov) {
    var box = $('blockList');
    if (!box) return;
    var list = ov.blocklist || [];
    if (!list.length) { box.innerHTML = '<div class="empty-line">' + esc(t('noBlocked')) + '</div>'; return; }
    var html = '';
    list.forEach(function (b) {
      html += '<div class="admin-item"><div class="ai-head"><code>' + esc(b.domain) + '</code>' +
        (b.builtin ? '<span class="pill neutral">' + esc(t('builtin')) + '</span>' : '') +
        '<span class="muted">' + esc(b.reason || '') + '</span><span class="spacer"></span>' +
        (b.builtin ? '' : '<button type="button" class="mini-btn danger" data-unblock="' + esc(b.domain) + '">' + esc(t('del')) + '</button>') +
        '</div></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('[data-unblock]').forEach(function (b) {
      b.addEventListener('click', function () {
        var domain = b.getAttribute('data-unblock');
        if (!window.confirm(t('confirmUnblock'))) return;
        adminApi('/api/admin/blocklist/' + encodeURIComponent(domain), { method: 'DELETE' }).then(function (d) {
          if (d.ok) { toast(t('deleted'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');
        });
      });
    });
  }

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

    $('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var tok = $('adminToken').value.trim();
      if (!tok) { showMsg('loginMsg', t('tokenMissing'), 'err'); return; }
      setToken(tok);
      showMsg('loginMsg', '');
      loadOverview().then(function () { $('adminToken').value = ''; });
    });
    $('logoutAdminBtn').addEventListener('click', function () { setToken(''); $('adminToken').value = ''; showLogin(); });
    $('logoutDashBtn').addEventListener('click', function () { setToken(''); showLogin(); });
    $('refreshBtn').addEventListener('click', function () { loadOverview(); toast(t('refreshBtn'), 'ok'); });
    $('linkSearch').addEventListener('input', function () { state.search = $('linkSearch').value; if (state.overview) renderAllLinks(state.overview); });

    $('offResetBtn').addEventListener('click', function () {
      ['offCode', 'offUrl', 'offTitle', 'offTitleEn', 'offDesc', 'offDescEn'].forEach(function (id) { $(id).value = ''; });
      $('offType').value = '302';
    });
    $('officialForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        code: $('offCode').value.trim(),
        url: $('offUrl').value.trim(),
        title: $('offTitle').value.trim(),
        titleEn: $('offTitleEn').value.trim(),
        description: $('offDesc').value.trim(),
        descriptionEn: $('offDescEn').value.trim(),
        redirectType: Number($('offType').value || 302),
      };
      if (!payload.code || !payload.url) { toast(t('error'), 'err'); return; }
      adminApi('/api/admin/official', { method: 'POST', json: payload }).then(function (d) {
        if (d.ok) { toast(t('saved'), 'ok'); $('offResetBtn').click(); loadOverview(); }
        else toast((lang === 'en' ? d.messageEn : d.message) || t('error'), 'err');
      });
    });

    $('blockForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var domain = $('blockDomain').value.trim();
      if (!domain) return;
      adminApi('/api/admin/blocklist', { method: 'POST', json: { domain: domain, reason: $('blockReason').value.trim() } }).then(function (d) {
        if (d.ok) { toast(t('saved'), 'ok'); $('blockDomain').value = ''; $('blockReason').value = ''; loadOverview(); }
        else toast((lang === 'en' ? d.messageEn : d.message) || t('error'), 'err');
      });
    });

    $('seedBtn').addEventListener('click', function () {
      adminApi('/api/admin/seed', { method: 'POST' }).then(function (d) {
        if (d.ok) { toast(t('seeded'), 'ok'); loadOverview(); } else toast(d.message || t('error'), 'err');
      });
    });

    applyLang();
    if (getToken()) loadOverview(); else showLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
