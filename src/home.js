// Parts the looks add to YouTube Music: a banner on the home page, playlist covers in the side bar,
// the panel with the current song, and the mark that lets the record turn. Styled in spotify.js and store.js.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const el = (name, props = {}, ...children) => {
    const e = Object.assign(document.createElement(name), props);
    e.append(...children);
    return e;
  };
  const look = () => document.documentElement.getAttribute('ytr-look');
  const off = () => look() === 'original';
  const $ = (s, root = document) => root.querySelector(s);
  const text = (e) => e?.textContent.replace(/\s+/g, ' ').trim() || '';
  const url = (src) => `url("${encodeURI(decodeURI(src))}")`;
  const large = (src) => src.replace(/=w\d+-h\d+/, '=w544-h544');

  const PICKS = 6;
  // YouTube Music's own store, where the queue and the tabs of the player are.
  window.__ytrQueue = () => { const { store } = $('ytmusic-player-queue').queue; return store.getState ? store : store.store; };
  // The first songs or albums of the home page, taken from what the page already shows.
  const picks = (page) => {
    const found = [];
    for (const item of page.querySelectorAll('ytmusic-responsive-list-item-renderer, ytmusic-two-row-item-renderer')) {
      const src = $('img', item)?.src || '', play = $('ytmusic-play-button-renderer', item) || $('a[href^="watch?"]', item), title = text($('.title', item));
      if (!play || !title || !src.startsWith('https:') || found.some((f) => f.title === title)) continue;
      found.push({ title, by: text($('.secondary-flex-columns, .subtitle', item)), src: large(src), play: () => play.click() });
      if (found.length === PICKS) break;
    }
    return found;
  };
  // YouTube Music hides its bars in a very narrow window and forgets to show them again.
  const bars = new CSSStyleSheet();
  bars.replaceSync('ytmusic-app-layout:not([is-mweb-modernization-enabled]) > :is(ytmusic-player-bar, ytmusic-nav-bar) { visibility: visible !important; } html[ytr-look="original"] :is(.ytr-now, .ytr-poster, .ytr-deck) { display: none; } @media (max-width: 480px) { html:is([ytr-look="store"], [ytr-look="seasonal"]) .ytr-hero { padding-right: 16px; } html:is([ytr-look="store"], [ytr-look="seasonal"]) .ytr-hero :is(.ytr-art, .ytr-art2) { display: none; } }');
  document.adoptedStyleSheets.push(bars);

  let hero, shown = '';
  const syncHero = () => {
    const page = $('ytmusic-browse-response#browse-page');
    const list = page && $('ytmusic-section-list-renderer > #contents', page);
    if (off() || !list || location.pathname !== '/') {
      // The player opens over the page, which then stays as it was.
      if (off() || location.pathname !== '/watch') { hero?.remove(); shown = ''; }
      return;
    }
    const [a, b, ...shelf] = picks(list);
    if (!a) return;
    const key = [a, b, ...shelf].map((p) => p?.src).join();
    if (key === shown && hero.isConnected) return;
    shown = key;
    hero?.remove();
    const withArt = (e, p) => { e.style.setProperty('--art', url(p.src)); return e; };
    const poster = (p, cls) => withArt(el('div', { className: cls }, el('i'), el('b', {}, p.title)), p);
    hero = el('section', { className: 'ytr-hero', ariaLabel: 'Pick of the day' },
      poster(a, 'ytr-art'), ...(b ? [poster(b, 'ytr-art ytr-art2')] : []),
      el('div', { className: 'ytr-hero-text' },
        el('h2', { title: a.title }, a.title), el('p', {}, a.by),
        el('div', { className: 'ytr-hero-now' }, el('i', { className: 'ytr-meter' }), el('button', { type: 'button', onclick: a.play }, 'Play'))),
      el('div', { className: 'ytr-shelf' }, ...shelf.map((p) => withArt(el('button', { type: 'button', title: p.title, ariaLabel: `Play ${p.title}`, onclick: p.play }, el('i')), p))));
    list.parentElement.insertBefore(hero, list.parentElement.firstChild);
    window.__ytrFitTitle();
  };
  // A long title gets smaller letters, so that it stays on two lines. If that is not enough, it loses its last words:
  // the room under the second line, for letters like g, would show the top of a third one.
  const fitTitle = () => {
    const h2 = hero?.isConnected && $('h2', hero);
    if (!h2) return;
    const words = h2.title.split(' ');
    const widest = Math.max(...words.map((w) => w.length), h2.title.length > 11 ? h2.title.length * 0.58 : 0);
    const start = Math.max(0.42, Math.min(1, 11 / widest));
    const text = document.createRange();
    const tooLong = () => {
      text.selectNodeContents(h2);
      return new Set([...text.getClientRects()].map((r) => Math.round(r.top))).size > 2;
    };
    h2.textContent = h2.title;
    hero.style.setProperty('--fit', start);
    for (let fit = start; tooLong() && fit > 0.42;) hero.style.setProperty('--fit', fit = Math.max(0.42, fit * 0.93));
    // Smaller letters do not help where the width follows the letters.
    if (tooLong()) hero.style.setProperty('--fit', start);
    while (tooLong() && words.length > 1) {
      words.pop();
      h2.textContent = `${words.join(' ').replace(/[\s,.:;([–-]+$/, '')}…`;
    }
  };
  window.addEventListener('resize', fitTitle);
  // Also called by fonts.js: another look or font has other widths.
  window.__ytrFitTitle = () => {
    fitTitle();
    document.fonts.ready.then(fitTitle);
  };

  // The side bar knows a playlist's name but not its cover. One request brings all of them.
  const covers = new Map([['VLLM', 'linear-gradient(135deg, #5038a0, #b9d8c8)']]);
  let asked = '';
  const walk = (node, visit) => {
    if (!node || typeof node !== 'object') return;
    visit(node);
    for (const v of Object.values(node)) walk(v, visit);
  };
  const syncCovers = async () => {
    if (off()) return;
    const entries = [...document.querySelectorAll('ytmusic-guide-entry-renderer')]
      .map((e) => [e, e.data?.navigationEndpoint?.browseEndpoint?.browseId || '']);
    const missing = entries.map(([, id]) => id).filter((id) => id.startsWith('VL') && !covers.has(id)).join();
    if (missing && missing !== asked) {
      asked = missing;
      try {
        walk(await $('ytmusic-app').networkManager.fetch('/browse', { browseId: 'FEmusic_liked_playlists' }), ({ musicTwoRowItemRenderer: p }) => {
          const id = p?.navigationEndpoint?.browseEndpoint?.browseId;
          const src = p?.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails?.[0]?.url;
          if (id && src?.startsWith('https:')) covers.set(id, url(src));
        });
      } catch {
        // Without covers the names stay, as in YouTube Music itself.
      }
    }
    for (const [e, id] of entries) {
      e.toggleAttribute('ytr-cover', covers.has(id));
      e.style.setProperty('--ytr-cover', covers.get(id) || 'none');
    }
  };

  let now, deck;
  const syncNow = () => {
    const meta = window.__ytrSong?.() || navigator.mediaSession?.metadata;
    const layout = $('ytmusic-app-layout');
    if (off() || !meta?.title || !layout) return;
    const art = meta.artwork?.at(-1)?.src || '';
    document.documentElement.style.setProperty('--ytr-song', art ? url(large(art)) : 'none');
    // What stands around the turntable: a poster behind it, a meter and the song's name below.
    const panel = $('ytmusic-player-page #main-panel');
    if (panel && look() === 'store') {
      deck ??= [el('div', { className: 'ytr-poster' }, el('i')), el('div', { className: 'ytr-deck' }, el('i', { className: 'ytr-meter' }), el('h2'), el('p'))];
      if (deck[0].parentElement !== panel) panel.append(...deck);
      $('h2', deck[1]).textContent = meta.title;
      $('p', deck[1]).textContent = meta.artist;
    }
    now?.remove();
    if (look() !== 'spotify') return;
    const queue = [...document.querySelectorAll('ytmusic-player-queue-item')];
    const next = queue.slice(queue.findIndex((q) => q.hasAttribute('selected')) + 1).slice(0, 4).map((q) => {
      const cover = el('i');
      const src = $('img', q)?.src || '';
      if (src.startsWith('https:')) cover.style.setProperty('--art', url(src));
      return el('button', { type: 'button', className: 'next', onclick: () => $('ytmusic-play-button-renderer', q)?.click() }, cover, el('b', {}, text($('.song-title', q))), el('small', {}, text($('.byline', q))));
    });
    now = el('aside', { className: 'ytr-now', ariaLabel: 'Now playing' },
      el('button', { type: 'button', className: 'big', ariaLabel: 'Open player', onclick: () => $('ytmusic-player-bar:not(#top-player-bar) .toggle-player-page-button')?.click() }),
      el('h2', {}, meta.title), el('p', {}, meta.artist), ...(next.length ? [el('h3', {}, 'Next up'), ...next] : []));
    layout.append(now);
  };

  // The Record Shop has its links in the top bar, so it starts with the side bar closed. Opening it is remembered.
  const guide = () => $('ytmusic-nav-bar')?.hasAttribute('guide-collapsed');
  const syncGuide = () => {
    const button = $('ytmusic-nav-bar #guide-button');
    if (!button || innerWidth < 1100) return;
    const store = look() === 'store';
    if (store && !guide() && localStorage.getItem('ytr-guide') !== 'open') { button.click(); localStorage.setItem('ytr-guide', 'closed'); }
    // YouTube Music remembers a closed side bar, so the other looks get it back.
    if (!store && localStorage.getItem('ytr-guide') === 'closed') { if (guide()) button.click(); localStorage.removeItem('ytr-guide'); }
  };
  document.addEventListener('click', (e) => {
    if (e.isTrusted && e.target.closest?.('#guide-button') && look() === 'store') localStorage.setItem('ytr-guide', guide() ? 'open' : 'closed');
  }, true);

  // The record turns only while something plays and this window is in use, so it costs nothing behind a game.
  const live = () => {
    const v = $('#movie_player video');
    document.documentElement?.toggleAttribute('ytr-live', !!v && !v.paused && document.hasFocus() && !off());
  };
  let timer;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { syncGuide(); syncHero(); syncCovers(); syncNow(); live(); }, 400);
  };
  window.__ytrHome = later;
  addEventListener('focus', live);
  addEventListener('blur', live);
  for (const type of ['playing', 'pause', 'loadeddata']) document.addEventListener(type, (e) => e.target.localName === 'video' && later(), true);
  document.addEventListener('DOMContentLoaded', () => {
    const watch = new MutationObserver((changes) => changes.some((c) => !c.target.closest?.('.ytr-now, .ytr-hero')) && later());
    const start = () => {
      const parts = ['#browse-page', 'ytmusic-guide-renderer', 'ytmusic-player-queue'].map((s) => $(s));
      if (parts.includes(null)) return setTimeout(start, 500);
      for (const p of parts) watch.observe(p, { childList: true, subtree: true });
      later();
    };
    start();
  });
})();
