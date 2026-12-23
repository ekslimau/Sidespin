// Lyrics that follow the song, in the Lyrics tab of YouTube Music. Off by default, see lyrics.rs.
// There is no polling: one timer waits for the next line, and only while the lyrics can be seen.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const $ = (s) => document.querySelector(s);
  const video = () => $('#movie_player video');
  const TAB = '#tab-renderer[page-type="MUSIC_PAGE_TYPE_TRACK_LYRICS"]';
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .ytr-lyrics { display: none; flex: 1; min-height: 0; overflow: hidden auto; scrollbar-width: none; box-sizing: border-box; padding: 22vh 12px 34vh 4px; mask: linear-gradient(transparent, #000 14%, #000 80%, transparent); }
    #side-panel:has(> ${TAB}) > .ytr-lyrics { display: block; }
    #side-panel:has(> .ytr-lyrics) > ${TAB} { display: none !important; }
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

  let on = false, song = '', lines = [], list, current = -1, timer;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // "[01:02.50] text", with more than one time when a line repeats.
  const parse = (lrc) => lrc.split('\n').flatMap((row) => {
    const text = row.replace(/\[[^\]]*\]|<\d+:[^>]*>/g, '').trim();
    return [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => ({ at: m[1] * 60 + +m[2], text }));
  }).sort((a, b) => a.at - b.at);

  const drop = () => { clearTimeout(timer); list?.remove(); list = null; lines = []; current = -1; };

  const follow = () => {
    clearTimeout(timer);
    const v = video();
    if (!list || !v || document.hidden || !list.offsetParent) return;
    const now = v.currentTime + 0.15;
    const i = lines.findLastIndex((l) => l.at <= now);
    if (i !== current) {
      list.children[current]?.removeAttribute('aria-current');
      current = i;
      const row = list.children[i];
      row?.setAttribute('aria-current', 'true');
      // Someone who is reading ahead or tabbing through the lines is left alone.
      if (row && !list.matches(':hover, :focus-within')) list.scrollTo({ top: row.offsetTop - list.offsetTop - list.clientHeight * 0.4, behavior: still.matches ? 'auto' : 'smooth' });
    }
    const next = lines[i + 1];
    if (next && !v.paused) timer = setTimeout(follow, Math.max(50, (next.at - now) / (v.playbackRate || 1) * 1000));
  };

  window.__ytrLyrics = (id, lrc) => {
    if (id !== song) return;
    drop();
    lines = lrc ? parse(lrc) : [];
    const panel = $('#side-panel.ytmusic-player-page');
    if (lines.length < 2 || !panel) return drop();
    list = document.createElement('div');
    list.className = 'ytr-lyrics';
    list.append(...lines.map(({ at, text }) => {
      const row = document.createElement('button');
      const span = document.createElement('span');
      row.type = 'button';
      span.textContent = text || '♪';
      row.append(span);
      row.onclick = () => { $('#movie_player')?.seekTo?.(at, true); };
      return row;
    }));
    panel.append(list);
    follow();
  };

  const ask = () => {
    const v = video(), meta = navigator.mediaSession?.metadata;
    if (!on || !meta?.title || !meta.artist || !(v?.duration > 1)) return;
    const id = `${meta.title}\n${meta.artist}\n${Math.round(v.duration)}`;
    if (id === song) return;
    song = id;
    drop();
    // Words that name the upload, not the song.
    const title = meta.title.replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|m\/?v|remaster(ed)?|hd|4k)\b[^)\]]*[)\]]/gi, '').trim() || meta.title;
    window.ipc.postMessage(JSON.stringify({ lyrics: { id, title, artist: meta.artist, duration: v.duration } }));
  };

  // The metadata arrives a moment after the sound.
  const later = () => { setTimeout(ask, 800); follow(); };
  for (const type of ['playing', 'pause', 'seeked', 'ratechange', 'durationchange']) document.addEventListener(type, (e) => e.target === video() && later(), true);
  document.addEventListener('visibilitychange', follow);
  document.addEventListener('click', (e) => e.target.closest?.('tp-yt-paper-tab, .toggle-player-page-button, .middle-controls') && setTimeout(() => { current = -1; follow(); }, 400), true);
  window.__ytrOnPageSettings?.((s) => {
    on = !!s?.syncedLyrics;
    if (on) ask();
    else { song = ''; drop(); }
  });
})();
