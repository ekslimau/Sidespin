// Comments that name a moment, such as "1:12 this part", appear when the song gets there. Only in YouTube Music's
// open player. About 3 in 100 comments name a moment, mostly below the first 80, so up to 300 are read, a page at a
// time. What was found is kept for the next time the song plays. One timer waits for the next moment.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const $ = (s) => document.querySelector(s);
  const video = () => $('#movie_player video');
  const PAGES = 15, ENOUGH = 10, GAP = 6, SHOW = 6500, PAUSE = 1200, KEEP = 100;
  const stored = () => { try { return JSON.parse(localStorage.getItem('ytr-moments')) || []; } catch { return []; } };
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .ytr-said { position: absolute; z-index: 3; left: 0; bottom: 8px; box-sizing: border-box; width: max-content; max-width: min(340px, 100%); padding: 12px 16px; border-radius: 14px; background: #2a2a2af2; color: #fff; box-shadow: 0 10px 26px #0008; pointer-events: none; }
    .ytr-said b { display: block; margin-bottom: 2px; font-size: 14px; font-weight: 700; }
    .ytr-said span { font-size: 16px; line-height: 1.35; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow-wrap: anywhere; }
    #main-panel.ytmusic-player-page { position: relative; }
    html[ytr-look="store"] .ytr-said { border-radius: 2px; background: #ffd400; color: #15120f; box-shadow: 3px 5px 0 #0004; rotate: -1.5deg; }
    html[ytr-look="store"] .ytr-said:nth-child(even) { background: #f2e4c4; rotate: 1deg; }
    @media (prefers-reduced-motion: no-preference) { .ytr-said { transition: opacity .25s, translate .25s cubic-bezier(.2, .8, .2, 1); } @starting-style { .ytr-said { opacity: 0; translate: 0 14px; } } }`);
  document.adoptedStyleSheets.push(sheet);

  let on = false, song = '', said = [], timer, hide, note, token = 0;
  const drop = () => { clearTimeout(hide); note?.remove(); note = null; };

  // [{ at, by, text }] for the comments with one or two times in them. More than that is a list of songs or chapters.
  window.__ytrMoments = (comments, length) => {
    const found = [];
    for (const { by, text } of comments) {
      const times = [...text.matchAll(/(?<![\d:.,])(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?![\d:])(?!\s*(?:[ap]\.?m\b))/gi)];
      if (!times.length || times.length > 2 || /https?:/.test(text)) continue;
      const [all, h = 0, m, s] = times[0];
      const at = h * 3600 + m * 60 + +s;
      // A time in the middle of a sentence belongs to it.
      const rest = (text.trim().startsWith(all) ? text.trim().slice(all.length).replace(/^[\s:,.–-]+/, '') : text).replace(/\s+/g, ' ').trim();
      if (at < length - 1 && rest.replace(all, '').trim().length > 1 && !found.some((f) => Math.abs(f.at - at) < GAP)) found.push({ at, by, text: rest });
    }
    return found.sort((a, b) => a.at - b.at);
  };

  const open = () => !window.__ytrHidden() && !!$('ytmusic-player-page[player-page-open]');
  const follow = () => {
    clearTimeout(timer);
    const v = video();
    if (!v || v.paused || !said.length || !open()) return;
    const next = said.find((c) => c.at > v.currentTime);
    if (!next) return;
    timer = setTimeout(() => {
      if (Math.abs(video().currentTime - next.at) < 1.5 && open()) show(next);
      follow();
    }, Math.max(100, (next.at - v.currentTime) / (v.playbackRate || 1) * 1000 + 60));
  };
  const show = ({ by, text }) => {
    drop();
    note = document.createElement('div');
    note.className = 'ytr-said';
    const name = document.createElement('b'), words = document.createElement('span');
    name.textContent = by;
    words.textContent = text;
    note.append(name, words);
    $('ytmusic-player-page #main-panel')?.append(note);
    hide = setTimeout(drop, SHOW);
  };

  const load = async (tries = 4) => {
    const v = video(), id = $('#movie_player')?.getVideoData?.().video_id;
    if (!on || !id || id === song || !(v?.duration > 1) || !open() || !document.hasFocus()) return;
    const mine = ++token;
    const known = stored().find(([k]) => k === id);
    if (known) {
      song = id;
      said = known[1];
      drop();
      return follow();
    }
    try {
      const tabs = window.__ytrQueue().getState().playerPage.playerPageTabs;
      const list = tabs.map((t) => (t.tabRenderer || t).content?.sectionListRenderer).find((c) => c?.targetId === id);
      let next = list?.continuations?.[0]?.reloadContinuationData?.continuation;
      // The tabs of a new song arrive some time after its sound.
      if (!next) { if (tries) setTimeout(() => mine === token && load(tries - 1), 2000); return; }
      song = id;
      said = [];
      drop();
      const comments = [];
      for (let page = 0; next && page < PAGES && said.length < ENOUGH; page++) {
        const r = await $('ytmusic-app').networkManager.fetch('/next', { continuation: next });
        if (mine !== token) return;
        for (const m of r.frameworkUpdates?.entityBatchUpdate?.mutations || []) {
          const c = m.payload?.commentEntityPayload;
          if (c?.properties?.content?.content) comments.push({ by: c.author?.displayName || '', text: c.properties.content.content });
        }
        said = window.__ytrMoments(comments, v.duration);
        const items = (r.onResponseReceivedEndpoints || []).flatMap((e) => (e.reloadContinuationItemsCommand || e.appendContinuationItemsAction)?.continuationItems || []);
        next = items.at(-1)?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
        follow();
        await wait(PAUSE);
        if (mine !== token) return;
        // Nothing is fetched while a game or another window is in use. Coming back starts the search again.
        if (!open() || !document.hasFocus()) { song = ''; return; }
      }
      localStorage.setItem('ytr-moments', JSON.stringify([[id, said], ...stored().filter(([k]) => k !== id)].slice(0, KEEP)));
    } catch {
      // Without comments the song simply plays on.
    }
  };

  const later = () => { follow(); setTimeout(load, 1500, 4); };
  for (const type of ['playing', 'pause', 'seeked', 'ratechange']) document.addEventListener(type, (e) => e.target === video() && later(), true);
  window.addEventListener('visibilitychange', later, true);
  window.addEventListener('focus', later);
  document.addEventListener('click', (e) => e.target.closest?.('.toggle-player-page-button, .middle-controls') && setTimeout(later, 500), true);
  window.__ytrOnPageSettings?.((s) => {
    on = !!s?.timedComments;
    if (on) load();
    else { token++; song = ''; said = []; clearTimeout(timer); drop(); }
  });
})();
