// Teste pentru Resources/filter.js, pe un DOM imitat după feedul Instagram.
// Rulare: cd tests && npm install && node filter.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const { JSDOM } = require('jsdom');

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'Resources', 'filter.js'), 'utf8');

function makeWindow(url, settings, html) {
  const dom = new JSDOM(html || '<!doctype html><html><head></head><body><main></main></body></html>', {
    url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.__FM_SETTINGS = settings || {};
  window.__posted = [];
  window.webkit = { messageHandlers: { fm: { postMessage: (m) => window.__posted.push(m) } } };
  window.eval(SCRIPT);
  return window;
}

// Obiectele vin din alt context JS (jsdom), le comparăm ca date simple.
const plain = (o) => JSON.parse(JSON.stringify(o));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; }
}

const FEED = `<!doctype html><html><head></head><body><main><div id="feed">
  <article id="normal"><header><a href="/prieten/">prieten</a></header><img src="x.jpg"><a href="/p/ABC123/">acum 2 ore</a></article>
  <article id="reel"><header><a href="/altcineva/">altcineva</a></header><a href="/reel/XYZ/">acum 3 ore</a></article>
  <article id="video"><header><a href="/al3lea/">al3lea</a></header><video src="v.mp4"></video></article>
  <article id="ad-en"><header><a href="/brand/">brand</a><span>Sponsored</span></header><img src="a.jpg"></article>
  <article id="ad-ro"><header><a href="/brand2/">brand2</a><div><span>Sponsorizat</span></div></header><img src="b.jpg"></article>
  <article id="sugg"><header><a href="/strain/">strain</a><span>Suggested for you</span></header><img src="c.jpg"></article>
  <div id="carousel-wrap"><div><h4>Suggested for you</h4><a href="/cont1/">cont1</a><a href="/cont2/">cont2</a></div></div>
  <article id="caption"><a href="/p/DEF/">post</a><span>Am fost la mare, a fost sponsored de nimeni haha</span></article>
</div>
<nav><a id="nav-home" href="/">Acasă</a><a id="nav-explore" href="/explore/">Caută</a><a id="nav-reels" href="/reels/">Reels</a><a id="nav-dm" href="/direct/inbox/">Mesaje</a></nav>
</main></body></html>`;

(async () => {
  console.log('classify — setări implicite');
  const w = makeWindow('https://www.instagram.com/?variant=following', {});
  const c = w.__fm.classify;
  await test('feedul Following e permis', () => assert.equal(c('/', '?variant=following'), null));
  await test('acasă fără variantă → redirect la Following', () =>
    assert.deepEqual(plain(c('/', '')), { reason: 'home', redirect: '/?variant=following' }));
  await test('/reels/ blocat', () => assert.equal(c('/reels/', '').reason, 'reels'));
  await test('/reel/ID blocat', () => assert.equal(c('/reel/ABC/', '').reason, 'reels'));
  await test('tab-ul de reels din profil blocat', () => assert.equal(c('/prieten/reels/', '').reason, 'reels'));
  await test('profil cu nume care începe cu „reels” permis', () => assert.equal(c('/reelsofficial/', ''), null));
  await test('profil permis', () => assert.equal(c('/prieten/', ''), null));
  await test('postare /p/ permisă', () => assert.equal(c('/p/ABC/', ''), null));
  await test('/explore/ permis (căutarea), grila ascunsă din CSS', () => assert.equal(c('/explore/', ''), null));
  await test('/explore/search/ permis', () => assert.equal(c('/explore/search/', ''), null));
  await test('/explore/tags/x blocat', () => assert.equal(c('/explore/tags/mare/', '').reason, 'explore'));
  await test('DM-urile permise', () => assert.equal(c('/direct/t/123/', ''), null));
  await test('logarea permisă', () => assert.equal(c('/accounts/login/', '?next=/'), null));
  await test('Stories permise implicit', () => assert.equal(c('/stories/prieten/123/', ''), null));
  w.close();

  console.log('classify — doar mesaje / limită');
  const m = makeWindow('https://www.instagram.com/direct/inbox/', { messagesOnly: true });
  await test('acasă → inbox', () => assert.equal(m.__fm.classify('/', '').redirect, '/direct/inbox/'));
  await test('profil blocat', () => assert.equal(m.__fm.classify('/prieten/', '').reason, 'messages'));
  await test('conversație permisă', () => assert.equal(m.__fm.classify('/direct/t/1/', ''), null));
  await test('poză trimisă în DM permisă', () => assert.equal(m.__fm.classify('/p/ABC/', ''), null));
  await test('reel trimis în DM blocat', () => assert.ok(m.__fm.classify('/reel/ABC/', '')));
  await test('logarea permisă', () => assert.equal(m.__fm.classify('/accounts/login/', ''), null));
  m.close();
  const l = makeWindow('https://www.instagram.com/direct/inbox/', { limitReached: true });
  await test('limita atinsă forțează doar mesaje', () => assert.equal(l.__fm.classify('/prieten/', '').reason, 'limit'));
  l.close();

  console.log('ascunderea din feed');
  const f = makeWindow('https://www.instagram.com/?variant=following', {}, FEED);
  await wait(50);
  const hidden = (id) => f.document.getElementById(id).dataset.fmHidden;
  await test('postarea normală rămâne', () => assert.equal(hidden('normal'), undefined));
  await test('postarea cu reel ascunsă', () => assert.equal(hidden('reel'), 'reel'));
  await test('postarea video ascunsă', () => assert.equal(hidden('video'), 'reel'));
  await test('reclama „Sponsored” ascunsă', () => assert.equal(hidden('ad-en'), 'ad'));
  await test('reclama „Sponsorizat” ascunsă', () => assert.equal(hidden('ad-ro'), 'ad'));
  await test('postarea sugerată ascunsă', () => assert.equal(hidden('sugg'), 'suggested'));
  await test('caruselul de conturi sugerate ascuns', () => assert.equal(hidden('carousel-wrap'), 'suggested'));
  await test('descrierea care conține „sponsored” nu e ascunsă', () => assert.equal(hidden('caption'), undefined));
  await test('linkul de Reels din meniu ascuns din CSS', () =>
    assert.ok(f.document.getElementById('fm-style').textContent.includes('a[href*="/reels/"]')));

  // Postări încărcate mai târziu (scroll)
  const later = f.document.createElement('article');
  later.id = 'later-ad';
  later.innerHTML = '<header><a href="/x/">x</a><span>Sponsored</span></header>';
  f.document.getElementById('feed').appendChild(later);
  await wait(350);
  await test('reclamă apărută după scroll ascunsă', () => assert.equal(hidden('later-ad'), 'ad'));

  await test('click pe Reels oprit', () => {
    const ev = new f.MouseEvent('click', { bubbles: true, cancelable: true });
    f.document.getElementById('nav-reels').dispatchEvent(ev);
    assert.equal(ev.defaultPrevented, true);
    assert.equal(f.document.getElementById('fm-toast').textContent, 'Reels sunt oprite');
  });
  await test('click pe Mesaje merge normal', () => {
    const ev = new f.MouseEvent('click', { bubbles: true, cancelable: true });
    f.document.getElementById('nav-dm').addEventListener('click', (e) => e.preventDefault(), { once: true });
    f.document.getElementById('nav-dm').dispatchEvent(ev);
    assert.equal(f.document.getElementById('fm-toast').textContent, 'Reels sunt oprite'); // niciun mesaj nou
  });
  await test('aplicația primește adresa curentă', () =>
    assert.deepEqual(plain(f.__posted[0]), { type: 'path', path: '/' }));
  f.close();

  console.log('cu filtrele oprite');
  const off = makeWindow('https://www.instagram.com/?variant=following',
    { blockReels: false, hideAds: false, hideSuggested: false }, FEED);
  await wait(50);
  await test('nimic ascuns', () =>
    assert.equal(off.document.querySelectorAll('[data-fm-hidden]').length, 0));
  await test('/reels/ permis', () => assert.equal(off.__fm.classify('/reels/', ''), null));
  off.close();

  console.log('ascunderea doar în feed, nu în DM-uri');
  const dm = makeWindow('https://www.instagram.com/direct/new/', {},
    '<!doctype html><html><body><main><article id="a"><span>Suggested</span><a href="/om/">om</a></article></main></body></html>');
  await wait(50);
  await test('lista „Suggested” din DM-uri rămâne', () =>
    assert.equal(dm.document.getElementById('a').dataset.fmHidden, undefined));
  dm.close();

  console.log(`\n${passed} teste trecute${process.exitCode ? ', unele au picat' : ''}`);
  process.exit(process.exitCode || 0);
})();
