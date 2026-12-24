// Your Stats on a phone: reports what plays to lib.rs, and shows the shared panel from src/stats.js.
(() => {
  const music = location.hostname === 'music.youtube.com';
  if (window.top !== window || !(music || /^(m|www)\.youtube\.com$/.test(location.hostname))) return;
  const send = (m) => window.ipc.postMessage(JSON.stringify(m));
  const player = () => document.querySelector('#movie_player');
  let settings, video, playId = 0, lastId = '', counting = true;

  const current = () => {
    const p = player();
    const playing = settings?.statsEnabled && video && !video.paused && !video.ended && !p?.classList.contains('ad-showing')
      && (music || /^\/(watch|shorts|live)/.test(location.pathname));
    const song = playing && window.__ytrSong();
    if (!song) return null;
    const id = p.getVideoData().video_id;
    if (id !== lastId) playId++;
    lastId = id;
    // For a moment after a change this can still be the answer for the previous song.
    const r = p.getPlayerResponse?.();
    const info = r?.videoDetails?.videoId === id ? r : null;
    const cover = info?.videoDetails.thumbnail?.thumbnails?.at(-1)?.url || '';
    return {
      music, playId, title: song.title, artist: song.artist,
      art: music && /googleusercontent|ggpht/.test(cover) ? cover : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      category: info?.microformat?.playerMicroformatRenderer?.category,
    };
  };
  const report = () => {
    const playing = current();
    if (!playing && !counting) return;
    counting = !!playing;
    send({ playing });
  };

  for (const type of ['playing', 'pause', 'ended', 'durationchange']) {
    document.addEventListener(type, (e) => {
      if (!(e.target instanceof HTMLVideoElement) || !e.target.closest('#movie_player')) return;
      video = e.target;
      // A repeated song counts as a new play.
      if (type === 'ended') lastId = '';
      report();
      // The title and the cover can arrive a moment after the sound.
      if (type === 'playing') setTimeout(report, 1500);
    }, true);
  }
  // A video can play on in a corner after its page was left.
  document.addEventListener('timeupdate', () => {
    if (counting && !music && !/^\/(watch|shorts|live)/.test(location.pathname)) report();
  }, true);

  window.__ytrOnPageSettings((s) => {
    settings = s;
    report();
  });

  let panel;
  const build = () => {
    // The name matters: the looks give their colours to ytr-controls.
    const host = document.createElement('ytr-controls');
    host.setAttribute('dark', '');
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;margin:0';
    const root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(window.__ytrStatsPanel.CSS);
    root.adoptedStyleSheets = [sheet];
    panel = window.__ytrStatsPanel.build({
      music, clear: () => send({ clearStats: true }), keep: (pictures) => send({ pictures }), genresOn: () => settings?.genres,
      showGenres: () => {
        settings = { ...settings, genres: true };
        window.ytrHost?.postMessage('{"genres":true}');
        send({ getStats: true, genres: true });
      },
    });
    root.append(panel.dialog);
    document.documentElement.append(host);
  };
  window.__ytrOpenStats = () => {
    if (!panel) build();
    if (panel.dialog.open) return;
    send({ getStats: true, genres: !!settings?.genres });
    panel.open();
  };
  // For the Back button of the phone. Tells whether there was something to close.
  window.__ytrCloseStats = () => {
    if (!panel?.dialog.open) return false;
    panel.dialog.close();
    return true;
  };
})();
