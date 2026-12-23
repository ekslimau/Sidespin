// Parts the looks add to YouTube Music: a banner on the home page, playlist covers in the side bar,
// the panel with the current song, and the mark that lets the record turn. Styled in spotify.js and store.js.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const el = (name, props = {}, ...children) => {
    const e = Object.assign(document.createElement(name), props);
    e.append(...children);
    return e;
  };
  const off = () => document.documentElement.getAttribute('ytr-look') === 'original';
  const $ = (s, root = document) => root.querySelector(s);
  const text = (e) => e?.textContent.replace(/\s+/g, ' ').trim() || '';
  const url = (src) => `url("${encodeURI(decodeURI(src))}")`;
  const large = (src) => src.replace(/=w\d+-h\d+/, '=w544-h544');

  // The first songs or albums of the home page, taken from what the page already shows.
  const picks = (page) => {
    const found = [];
    for (const item of page.querySelectorAll('ytmusic-responsive-list-item-renderer, ytmusic-two-row-item-renderer')) {
      const src = $('img', item)?.src || '', play = $('ytmusic-play-button-renderer', item), title = text($('.title', item));
      if (!play || !title || !src.startsWith('https:') || found.some((f) => f.title === title)) continue;
      found.push({ title, by: text($('.secondary-flex-columns, .subtitle', item)), src: large(src), play: () => play.click() });
      if (found.length === 2) break;
    }
    return found;
  };
  // YouTube Music hides its bars in a very narrow window and forgets to show them again.
  const bars = new CSSStyleSheet();
  bars.replaceSync('ytmusic-app-layout:not([is-mweb-modernization-enabled]) > :is(ytmusic-player-bar, ytmusic-nav-bar) { visibility: visible !important; } @media (max-width: 480px) { html:is([ytr-look="store"], [ytr-look="seasonal"]) .ytr-hero { padding-right: 16px; } html:is([ytr-look="store"], [ytr-look="seasonal"]) .ytr-hero :is(.ytr-art, .ytr-art2) { display: none; } }');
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
    const [a, b] = picks(list);
    if (!a) return;
    const key = `${a.src}${b?.src}`;
    if (key === shown && hero.isConnected) return;
    shown = key;
    hero?.remove();
    const poster = (p, cls) => {
      const art = el('div', { className: cls }, el('b', {}, p.title));
      art.style.setProperty('--art', url(p.src));
      return art;
    };
    hero = el('section', { className: 'ytr-hero', ariaLabel: 'Pick of the day' },
      poster(a, 'ytr-art'), ...(b ? [poster(b, 'ytr-art ytr-art2')] : []),
      el('h2', {}, a.title), el('p', {}, a.by),
      el('button', { type: 'button', onclick: a.play }, 'Play'));
    list.parentElement.insertBefore(hero, list.parentElement.firstChild);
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

  let now;
  const syncNow = () => {
    const meta = navigator.mediaSession?.metadata;
    const layout = $('ytmusic-app-layout');
    if (off() || !meta?.title || !layout) return;
    const art = meta.artwork?.at(-1)?.src || '';
    document.documentElement.style.setProperty('--ytr-song', art ? url(large(art)) : 'none');
    document.documentElement.style.setProperty('--ytr-title', JSON.stringify(meta.title));
    const queue = [...document.querySelectorAll('ytmusic-player-queue-item')];
    const next = queue.slice(queue.findIndex((q) => q.hasAttribute('selected')) + 1).slice(0, 4).map((q) => {
      const cover = el('i');
      const src = $('img', q)?.src || '';
      if (src.startsWith('https:')) cover.style.setProperty('--art', url(src));
      return el('button', { type: 'button', className: 'next', onclick: () => $('ytmusic-play-button-renderer', q)?.click() }, cover, el('b', {}, text($('.song-title', q))), el('small', {}, text($('.byline', q))));
    });
    now?.remove();
    now = el('aside', { className: 'ytr-now', ariaLabel: 'Now playing' },
      el('button', { type: 'button', className: 'big', ariaLabel: 'Open player', onclick: () => $('ytmusic-player-bar:not(#top-player-bar) .toggle-player-page-button')?.click() }),
      el('h2', {}, meta.title), el('p', {}, meta.artist), ...(next.length ? [el('h3', {}, 'Next up'), ...next] : []));
    layout.append(now);
  };

  // The record turns only while something plays and this window is in use, so it costs nothing behind a game.
  const live = () => {
    const v = $('#movie_player video');
    document.documentElement?.toggleAttribute('ytr-live', !!v && !v.paused && document.hasFocus() && !off());
  };
  let timer;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { syncHero(); syncCovers(); syncNow(); live(); }, 400);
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
