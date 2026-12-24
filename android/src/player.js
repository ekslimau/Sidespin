// Tells the native service what plays, and runs the commands of its notification.
(() => {
  const music = location.hostname === 'music.youtube.com';
  if (window.top !== window || !(music || /^(m|www)\.youtube\.com$/.test(location.hostname))) return;

  // The mobile site fills this variable twice, and then only one of uBlock Origin's three rules for
  // it still works. This runs before those rules and removes the ad data in every case.
  let first;
  Object.defineProperty(window, 'ytInitialPlayerResponse', {
    configurable: true,
    get: () => first,
    set: (v) => {
      for (const key of ['adPlacements', 'playerAds', 'adSlots']) if (v) delete v[key];
      first = v;
    },
  });

  const player = () => document.querySelector('#movie_player');
  // Muted previews in the feed are not something the user plays.
  const onPlayerPage = () => music || /^\/(watch|shorts|live)/.test(location.pathname);
  let video = null, savedAt = 0, unmuted = false;

  // YouTube asks "leave this page?" while something plays. With the screen off nobody can answer, and the page stays frozen.
  window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);

  // "Open App" launches the official app, which this app does not allow.
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = 'a[href^="intent:"],a.app-install-link{display:none!important}';
    document.head.append(style);
  });
  // The same entry in the menu of YouTube Music has no link in the page, only in its data. The menu is ready before it opens.
  const hideAppEntry = () => {
    for (const e of document.querySelectorAll('ytmusic-guide-entry-renderer')) {
      const url = e.data?.navigationEndpoint?.urlEndpoint?.url || '';
      e.style.display = url.startsWith('https://app.music.youtube.com') ? 'none' : '';
    }
  };
  if (music) {
    document.addEventListener('pointerdown', hideAppEntry, true);
    window.addEventListener('load', () => setTimeout(hideAppEntry, 3000));
  }

  const save = () => {
    savedAt = Date.now();
    window.ipc?.postMessage(JSON.stringify({ resume: { url: location.href, pos: Math.floor(video?.currentTime || 0) } }));
  };

  const report = () => {
    if (!video || !onPlayerPage()) return;
    let d = {};
    try { d = player()?.getVideoData?.() || {}; } catch {}
    const len = Number.isFinite(video.duration) ? video.duration : 0;
    window.ytrHost?.postMessage(JSON.stringify({
      playing: !video.paused && !video.ended, ended: video.ended,
      title: d.title || document.title, artist: d.author || '',
      tall: video.videoHeight > video.videoWidth,
      picture: video.videoWidth > 0,
      pos: Math.round(video.currentTime * 1000), len: Math.round(len * 1000),
    }));
  };

  // Media events do not bubble, so they are caught on the way down.
  for (const type of ['playing', 'pause', 'ended', 'seeked', 'durationchange']) {
    document.addEventListener(type, (e) => {
      const v = e.target;
      if (!(v instanceof HTMLVideoElement) || !v.closest('#movie_player')) return;
      video = v;
      // The mobile site starts a page it opens by itself without sound.
      if (type === 'playing' && !unmuted && onPlayerPage()) {
        unmuted = true;
        if (v.muted) player()?.unMute?.();
      }
      report();
      // The title can arrive a moment after the sound.
      if (type === 'playing') setTimeout(report, 1500);
      if (onPlayerPage()) save();
    }, true);
  }
  document.addEventListener('timeupdate', (e) => {
    if (e.target === video && onPlayerPage() && Date.now() - savedAt > 15000) save();
  }, true);

  const click = (selector) => { const b = document.querySelector(selector); b?.click(); return !!b; };
  window.__ytrCmd = (cmd, arg) => {
    const p = player(), v = video || document.querySelector('#movie_player video');
    if (cmd === 'play') {
      document.querySelector('ytmusic-you-there-renderer button')?.click();
      p?.playVideo ? p.playVideo() : v?.play();
    } else if (cmd === 'pause') {
      p?.pauseVideo ? p.pauseVideo() : v?.pause();
    } else if (cmd === 'next') {
      click('ytmusic-player-bar .next-button') || p?.nextVideo?.();
    } else if (cmd === 'prev') {
      click('ytmusic-player-bar .previous-button') || p?.previousVideo?.();
    } else if (cmd === 'seek' && v) {
      v.currentTime = arg / 1000;
    }
  };
})();
