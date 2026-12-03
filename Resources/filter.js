// Feedul Meu — scriptul care curăță instagram.com în aplicație.
// Rulează la începutul fiecărei pagini (documentStart), doar în cadrul principal.
// Setările vin din aplicație în window.__FM_SETTINGS, înainte de acest script.
(() => {
  'use strict';
  if (window.__fmInstalled) return;
  window.__fmInstalled = true;

  const DEFAULTS = {
    followingOnly: true,  // feedul de acasă = doar oameni pe care îi urmărești
    blockReels: true,     // fără Reels (pagini, tab, postări video în feed)
    blockExplore: true,   // fără grila Explore; căutarea rămâne
    hideAds: true,        // ascunde postările sponsorizate
    hideSuggested: true,  // ascunde postările și conturile sugerate
    blockStories: false,  // fără Stories
    messagesOnly: false,  // doar DM-uri
    limitReached: false,  // limita zilnică s-a terminat (forțează doar DM-uri)
  };
  const S = Object.assign({}, DEFAULTS, window.__FM_SETTINGS || {});
  if (S.limitReached) S.messagesOnly = true;

  const HOME_FOLLOWING = '/?variant=following';
  const DM_HOME = '/direct/inbox/';

  // Pagini de care are nevoie logarea / contul; nu le blocăm niciodată.
  const ACCOUNT_PREFIXES = [
    '/accounts/', '/challenge/', '/two_factor', '/auth_platform/', '/oauth/',
    '/consent/', '/privacy/', '/legal/', '/emails/', '/session/', '/api/',
    '/ajax/', '/graphql', '/web/', '/sync/', '/data/', '/logging/', '/direct',
  ];

  const AD_LABELS = new Set([
    'sponsored', 'ad', 'sponsorizat', 'sponsorizată', 'sponsorizata',
    'publicitate', 'reclamă', 'reclama', 'anunț', 'anunt',
  ]);
  const SUGGESTED_LABELS = new Set([
    'suggested', 'suggested for you', 'suggested posts', 'suggested reels',
    'suggested accounts', 'suggestions for you',
    'sugestii', 'sugestii pentru tine', 'sugerat', 'sugerat pentru tine',
    'sugerate pentru tine', 'postări sugerate', 'postari sugerate',
    'recomandat pentru tine', 'recomandate pentru tine',
  ]);

  // ---------- Reguli pentru adrese ----------

  const isAccountPath = (p) => ACCOUNT_PREFIXES.some((x) => p.startsWith(x));
  const isReelsPath = (p) =>
    /^\/reels?(\/|$)/.test(p) ||        // /reel/ID, /reels/, /reels/ID
    /^\/[^/]+\/reels?(\/|$)/.test(p);   // /utilizator/reels/, /utilizator/reel/ID
  const isExploreGridPath = (p) =>
    /^\/explore(\/|$)/.test(p) && !/^\/explore\/(search\/?)?$/.test(p) && p !== '/explore';
  const isStoriesPath = (p) => /^\/stories(\/|$)/.test(p);
  const hasFollowingVariant = (search) =>
    new URLSearchParams(search).get('variant') === 'following';

  function safeHome() {
    if (S.messagesOnly) return DM_HOME;
    return S.followingOnly && !followingUnsupported() ? HOME_FOLLOWING : '/';
  }

  // Decide ce facem cu o adresă de pe instagram.com.
  // Întoarce null (e voie) sau {reason, redirect}.
  function classify(pathname, search) {
    const p = pathname || '/';
    if (S.messagesOnly) {
      if (p === '/') return { reason: 'home-dm', redirect: DM_HOME };
      if (isAccountPath(p) || p.startsWith('/p/')) return null;
      return { reason: S.limitReached ? 'limit' : 'messages', redirect: DM_HOME };
    }
    if (isAccountPath(p)) return null;
    if (S.blockReels && isReelsPath(p)) return { reason: 'reels', redirect: null };
    if (S.blockExplore && isExploreGridPath(p)) return { reason: 'explore', redirect: null };
    if (S.blockStories && isStoriesPath(p)) return { reason: 'stories', redirect: null };
    if (p === '/' && S.followingOnly && !hasFollowingVariant(search) && !followingUnsupported()) {
      return { reason: 'home', redirect: HOME_FOLLOWING };
    }
    return null;
  }

  // Dacă Instagram ignoră ?variant=following, nu intrăm într-o buclă de redirecturi.
  function followingUnsupported() {
    try {
      const t = Number(localStorage.getItem('fm_following_unsupported') || 0);
      return Date.now() - t < 30 * 60 * 1000;
    } catch (_) { return false; }
  }
  // Aplicația pornește mereu pe /?variant=following. Dacă adresa rămâne așa, merge.
  function confirmFollowingWorks() {
    setTimeout(() => {
      if (location.pathname === '/' && hasFollowingVariant(location.search)) {
        try {
          localStorage.removeItem('fm_following_unsupported');
          sessionStorage.removeItem('fm_follow_redirect');
        } catch (_) {}
      }
    }, 4000);
  }
  function noteFollowingRedirect() {
    try {
      const last = Number(sessionStorage.getItem('fm_follow_redirect') || 0);
      if (Date.now() - last < 15000) {
        localStorage.setItem('fm_following_unsupported', String(Date.now()));
        return false; // a doua oară în 15 s: renunțăm, rămânem pe feedul obișnuit
      }
      sessionStorage.setItem('fm_follow_redirect', String(Date.now()));
    } catch (_) { /* fără storage: mergem mai departe */ }
    return true;
  }

  // ---------- Mesaje scurte pe ecran ----------

  const MESSAGES = {
    reels: 'Reels sunt oprite',
    explore: 'Explore e oprit',
    stories: 'Stories sunt oprite',
    messages: 'Modul „doar mesaje” e pornit',
    limit: 'Gata pe azi. Mesajele rămân deschise.',
  };

  function toast(reason) {
    const text = MESSAGES[reason];
    if (!text) return;
    if (!document.body) {
      try { sessionStorage.setItem('fm_toast', reason); } catch (_) {}
      return;
    }
    let el = document.getElementById('fm-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fm-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('fm-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('fm-show'), 2200);
  }

  function showPendingToast() {
    try {
      const r = sessionStorage.getItem('fm_toast');
      if (r) { sessionStorage.removeItem('fm_toast'); toast(r); }
    } catch (_) {}
  }

  // ---------- Aplicarea regulilor ----------

  function post(msg) {
    try { window.webkit.messageHandlers.fm.postMessage(msg); } catch (_) {}
  }

  let lastHref = '';
  function enforce() {
    const href = location.href;
    if (href === lastHref) return;
    lastHref = href;
    post({ type: 'path', path: location.pathname });
    updatePageClasses();

    const verdict = classify(location.pathname, location.search);
    if (!verdict) return;
    if (verdict.reason === 'home') {
      if (noteFollowingRedirect()) location.replace(HOME_FOLLOWING);
      return;
    }
    try { sessionStorage.setItem('fm_toast', verdict.reason); } catch (_) {}
    location.replace(verdict.redirect || safeHome());
  }

  // Click pe un link blocat: îl oprim înainte să ajungă la Instagram.
  function onClick(e) {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    let url;
    try { url = new URL(a.getAttribute('href'), location.href); } catch (_) { return; }
    if (!/(^|\.)instagram\.com$/.test(url.hostname)) return;
    const verdict = classify(url.pathname, url.search);
    if (!verdict) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (verdict.reason === 'home' || verdict.reason === 'home-dm') {
      location.assign(verdict.redirect);
      return;
    }
    toast(verdict.reason);
  }

  // Instagram schimbă pagina fără reîncărcare (history API), deci urmărim și asta.
  function hookHistory() {
    for (const name of ['pushState', 'replaceState']) {
      const original = history[name];
      history[name] = function (state, title, url) {
        // Instagram poate „curăța” adresa de ?variant=following; o păstrăm.
        if (name === 'replaceState' && url != null && S.followingOnly && !S.messagesOnly &&
            hasFollowingVariant(location.search)) {
          try {
            const next = new URL(url, location.href);
            if (next.pathname === '/' && !next.searchParams.has('variant')) {
              next.searchParams.set('variant', 'following');
              url = next.pathname + next.search + next.hash;
            }
          } catch (_) {}
        }
        const result = original.call(this, state, title, url);
        enforce();
        return result;
      };
    }
    window.addEventListener('popstate', enforce);
    setInterval(enforce, 700);
  }

  // ---------- Ascunderea conținutului ----------

  function hide(el, reason) {
    if (!el || el.dataset.fmHidden) return;
    el.dataset.fmHidden = reason;
    el.style.setProperty('display', 'none', 'important');
    el.querySelectorAll('video').forEach((v) => { try { v.pause(); v.muted = true; } catch (_) {} });
  }

  // Containerul unei bucăți din feed care nu e <article> (ex. caruselul de conturi sugerate):
  // urcăm cât timp nu conține postări, ne oprim sub nodul care conține postările.
  function feedItemOf(el) {
    let node = el;
    while (node.parentElement && node.parentElement !== document.body) {
      const parent = node.parentElement;
      if (parent.tagName === 'MAIN' || parent.querySelector('article')) {
        return parent.querySelector('article') ? node : null;
      }
      node = parent;
    }
    return null;
  }

  function containerFor(el) {
    return el.closest('article') || feedItemOf(el);
  }

  function scanLabels() {
    if (!(S.hideAds || S.hideSuggested)) return;
    if (location.pathname !== '/') return; // doar în feedul de acasă
    const root = document.querySelector('main') || document.body;
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.nodeValue.trim().toLowerCase();
      if (!t || t.length > 30) continue;
      if (S.hideAds && AD_LABELS.has(t)) found.push([n.parentElement, 'ad']);
      else if (S.hideSuggested && SUGGESTED_LABELS.has(t)) found.push([n.parentElement, 'suggested']);
    }
    for (const [el, reason] of found) {
      if (!el || el.closest('[data-fm-hidden]')) continue;
      const box = containerFor(el);
      if (box) hide(box, reason);
    }
  }

  function scanPosts() {
    if (!S.blockReels) return;
    document.querySelectorAll('article:not([data-fm-hidden])').forEach((article) => {
      if (article.querySelector('a[href*="/reel/"], a[href*="/reels/"], video')) hide(article, 'reel');
    });
  }

  function scanStories() {
    if (!S.blockStories) return;
    document.querySelectorAll('[aria-label]:not([data-fm-hidden])').forEach((el) => {
      const label = el.getAttribute('aria-label') || '';
      if (/\bstor(y|ies)\b|povest/i.test(label)) hide(el.closest('li') || el, 'story');
    });
  }

  function scan() {
    scanPosts();
    scanLabels();
    scanStories();
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; scan(); }, 200);
  }

  // ---------- Stiluri ----------

  function updatePageClasses() {
    const html = document.documentElement;
    if (!html) return;
    html.classList.toggle('fm-explore', S.blockExplore && /^\/explore(\/|$)/.test(location.pathname));
  }

  function injectStyle() {
    const css = [
      S.blockReels ? 'a[href="/reels"], a[href*="/reels/"], a[href*="/reel/"] { display: none !important; }' : '',
      S.blockExplore ? 'html.fm-explore main a[href*="/p/"], html.fm-explore main a[href*="/reel/"] { display: none !important; }' : '',
      S.blockStories ? 'a[href^="/stories/"] { display: none !important; }' : '',
      'a[href*="apps.apple.com"], a[href*="itunes.apple.com"], a[href^="instagram://"] { display: none !important; }',
      '#fm-toast { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%) translateY(12px);',
      '  background: rgba(20,20,20,.92); color: #fff; font: 600 14px/1.3 -apple-system, system-ui, sans-serif;',
      '  padding: 10px 16px; border-radius: 999px; z-index: 2147483647; opacity: 0; pointer-events: none;',
      '  transition: opacity .2s, transform .2s; max-width: 80vw; text-align: center; }',
      '#fm-toast.fm-show { opacity: 1; transform: translateX(-50%) translateY(0); }',
    ].join('\n');
    const style = document.createElement('style');
    style.id = 'fm-style';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Pornire ----------

  injectStyle();
  hookHistory();
  document.addEventListener('click', onClick, true);
  enforce();
  if (S.followingOnly && hasFollowingVariant(location.search)) confirmFollowingWorks();

  const startObserver = () => {
    showPendingToast();
    scan();
    new MutationObserver(scheduleScan).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver, { once: true });

  // Pentru teste.
  window.__fm = { classify, scan, settings: S };
})();
