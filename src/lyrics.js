// Lyrics that follow the song, in the Lyrics tab of YouTube Music. Off by default, see lyrics.rs.
// There is no polling: one timer waits for the next line, and only while the lyrics can be seen. In the background
// nothing runs, and the lyrics of a new song are not looked up before the app is seen again.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const $ = (s) => document.querySelector(s);
  const video = () => $('#movie_player video');
  const TAB = '#tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]';
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .ytr-lyrics { display: none; flex: 1; min-height: 0; overflow: hidden auto; scrollbar-width: none; box-sizing: border-box; padding: 22vh 12px 34vh 4px; mask: linear-gradient(transparent, #000 14%, #000 80%, transparent); }
    #side-panel:has(> ${TAB}) > .ytr-lyrics:not(.ytr-plain) { display: block; }
    #side-panel:has(> .ytr-lyrics:not(.ytr-plain)) > ${TAB} { display: none !important; }
    /* A song without a Lyrics tab of its own: the tab is opened here, see openTab. */
    #side-panel[ytr-own] > .ytr-lyrics { display: block; } #side-panel[ytr-own] > #tab-renderer { display: none !important; }
    #side-panel:has(> .ytr-lyrics) tp-yt-paper-tab[aria-disabled="true"]:nth-of-type(2) { pointer-events: auto !important; cursor: pointer; opacity: 1; }
    #side-panel:has(> .ytr-lyrics) tp-yt-paper-tab:nth-of-type(2) .tab-content { opacity: 1 !important; }
    #side-panel[ytr-own] tp-yt-paper-tab:nth-of-type(2) .tab-content { text-decoration: underline; text-underline-offset: 6px; }
    html[ytr-look="store"] #side-panel[ytr-own] tp-yt-paper-tab { background: none; } html[ytr-look="store"] #side-panel[ytr-own] tp-yt-paper-tab .tab-content { color: #f8eed9 !important; }
    html[ytr-look="store"] #side-panel[ytr-own] tp-yt-paper-tab:nth-of-type(2) { background: var(--ytr-paper); } html[ytr-look="store"] #side-panel[ytr-own] tp-yt-paper-tab:nth-of-type(2) .tab-content { color: #15120f !important; text-decoration: none; }
    .ytr-plain { padding-top: 24px; mask: linear-gradient(#000 90%, transparent); }
    .ytr-plain p { margin: 0; padding: 4px; min-height: .6em; color: #fff; font: 700 clamp(20px, 1.9vw, 30px)/1.3 var(--ytr-disp, inherit); }
    html[ytr-look="store"] .ytr-plain p { font-weight: 400; color: #f8eed9; }
    .ytr-lyrics button { display: block; width: 100%; padding: 8px 4px; border: 0; background: none; cursor: pointer; text-align: left; text-wrap: balance;
      color: #fff; font-size: clamp(24px, 2.5vw, 40px); line-height: 1.2; font-weight: 800; font-family: var(--ytr-disp, inherit) !important; letter-spacing: -.01em; opacity: .5; transform: scale(.88); transform-origin: 0 50%; }
    .ytr-lyrics span { font-family: inherit !important; }
    .ytr-lyrics button:hover { opacity: .85; }
    .ytr-lyrics button[aria-current] { opacity: 1; transform: none; }
    .ytr-lyrics button:focus-visible { outline: 3px solid #fff; outline-offset: -3px; opacity: 1; }
    html[ytr-look="store"] .ytr-lyrics button { font-weight: 400; letter-spacing: 0; color: #f8eed9; opacity: .62; }
    html[ytr-look="store"] .ytr-lyrics button[aria-current] { opacity: 1; transform: rotate(-1.5deg); }
    html[ytr-look="store"] .ytr-lyrics button[aria-current] span { background: #ffd400; color: #15120f; box-decoration-break: clone; -webkit-box-decoration-break: clone; padding: 2px 12px; line-height: 1.38; }
    @media (prefers-reduced-motion: no-preference) { .ytr-lyrics button { transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .3s; } }`);
  document.adoptedStyleSheets.push(sheet);

  let on = false, song = '', lines = [], list, current = -1, timer, held = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // "[01:02.50] text", with more than one time when a line repeats.
  const parse = (lrc) => lrc.split('\n').flatMap((row) => {
    const text = row.replace(/\[[^\]]*\]|<\d+:[^>]*>/g, '').trim();
    return [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => ({ at: m[1] * 60 + +m[2], text }));
  }).sort((a, b) => a.at - b.at);

  const drop = () => { clearTimeout(timer); $('#side-panel[ytr-own]')?.removeAttribute('ytr-own'); list?.remove(); list = null; lines = []; current = -1; held = false; };

  // Each new line brings the list back to the song, also after someone scrolled away. Only a finger on the list
  // or the keyboard on one of its lines keeps it where it is.
  const busy = () => held || !!list.querySelector(':focus-visible');
  const touch = (e) => { held = e.touches.length > 0; };

  const follow = (again) => {
    clearTimeout(timer);
    const v = video();
    if (!list || !v || window.__ytrHidden() || !list.offsetParent) return;
    const now = v.currentTime + 0.15;
    const i = lines.findLastIndex((l) => l.at <= now);
    if (i !== current || again) {
      list.children[current]?.removeAttribute('aria-current');
      current = i;
      const row = list.children[i];
      row?.setAttribute('aria-current', 'true');
      if (row && !busy()) list.scrollTo({ top: row.offsetTop - list.offsetTop - list.clientHeight * 0.4, behavior: still.matches ? 'auto' : 'smooth' });
    }
    const next = lines[i + 1];
    if (next && !v.paused) timer = setTimeout(() => follow(), Math.max(50, (next.at - now) / (v.playbackRate || 1) * 1000));
  };

  // Lyrics without times are only read: nothing moves or lights up. YouTube Music's own come first.
  const showPlain = (text, panel) => {
    if (!text) return;
    list = document.createElement('div');
    list.className = 'ytr-lyrics ytr-plain';
    list.tabIndex = 0;
    list.append(...text.split('\n').map((line) => Object.assign(document.createElement('p'), { textContent: line.trim() })));
    panel.append(list);
  };
  const OFF = ':nth-of-type(2)[aria-disabled="true"]';
  const openTab = (e) => {
    const tab = e.target.closest?.('ytmusic-player-page tp-yt-paper-tab');
    const panel = tab && $('#side-panel.ytmusic-player-page');
    if (panel) panel.toggleAttribute('ytr-own', !!list && tab.matches(OFF));
  };
  document.addEventListener('click', openTab, true);

  window.__ytrLyrics = (id, lrc, plain) => {
    if (id !== song) return;
    drop();
    const panel = $('#side-panel.ytmusic-player-page');
    if (!panel) return;
    lines = lrc ? parse(lrc) : [];
    if (lines.length < 2) { lines = []; return showPlain(plain, panel); }
    list = document.createElement('div');
    list.className = 'ytr-lyrics';
    list.append(...lines.map(({ at, text }) => {
      const row = document.createElement('button');
      const span = document.createElement('span');
      row.type = 'button';
      span.textContent = text || '♪';
      row.append(span);
      row.onclick = () => { row.blur(); $('#movie_player')?.seekTo?.(at, true); };
      return row;
    }));
    for (const type of ['touchstart', 'touchend', 'touchcancel']) list.addEventListener(type, touch, { passive: true });
    panel.append(list);
    // Runs at once, and each time the tab is opened: until then nothing waits for the next line.
    new ResizeObserver(() => follow(true)).observe(list);
  };

  const ask = () => {
    const v = video(), meta = window.__ytrSong?.() || navigator.mediaSession?.metadata;
    if (!on || !meta?.title || !meta.artist || !(v?.duration > 1)) return;
    const id = `${meta.title}\n${meta.artist}\n${Math.round(v.duration)}`;
    if (id === song) return;
    drop();
    song = window.__ytrHidden() ? '' : id;
    if (!song) return;
    // Words that name the upload, not the song.
    const title = meta.title.replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|m\/?v|remaster(ed)?|hd|4k)\b[^)\]]*[)\]]/gi, '').trim() || meta.title;
    // Uploads by others are often called "Artist - Song", and a second artist can hide a match.
    const [, by, name] = /^(.+?)\s+[-–]\s+(.+)$/.exec(title) || [];
    const lead = meta.artist.split(/,|&|•/)[0].trim();
    const names = [[title, meta.artist], [title, lead], ...(by ? [[name, by]] : [])].filter(([t, a], i, all) => t && a && all.findIndex((x) => x.join() === `${t},${a}`) === i);
    window.ipc.postMessage(JSON.stringify({ lyrics: { id, names, duration: v.duration } }));
  };

  // The metadata arrives a moment after the sound.
  const later = () => { setTimeout(ask, 800); follow(); };
  for (const type of ['playing', 'pause', 'seeked', 'ratechange', 'durationchange']) document.addEventListener(type, (e) => e.target === video() && later(), true);
  window.addEventListener('visibilitychange', () => { ask(); follow(true); }, true);
  document.addEventListener('click', (e) => e.target.closest?.('tp-yt-paper-tab, .toggle-player-page-button, .middle-controls') && setTimeout(() => follow(true), 400), true);
  window.__ytrOnPageSettings?.((s) => {
    on = !!s?.syncedLyrics;
    if (on) ask();
    else { song = ''; drop(); }
  });
})();
