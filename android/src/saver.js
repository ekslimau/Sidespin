// Saves data and battery: a small picture while nobody sees it, and a limit on mobile data.
// YouTube has no sound-only mode for normal videos, and a reload would interrupt the sound.
(() => {
  const music = location.hostname === 'music.youtube.com';
  if (window.top !== window || !(music || /^(m|www)\.youtube\.com$/.test(location.hostname))) return;

  const STORE = 'yt-player-quality';
  const NAMES = { 144: 'tiny', 240: 'small', 360: 'medium', 480: 'large', 720: 'hd720', 1080: 'hd1080', 1440: 'hd1440', 2160: 'hd2160', 4320: 'highres' };
  let app = null, slow = false, done = '', stall = 0, before = 'medium', wait = 0;

  // What the user picked in YouTube's own menu. 0 is "Auto".
  const chosen = () => { try { return JSON.parse(JSON.parse(localStorage.getItem(STORE)).data).quality || 0; } catch { return 0; } };

  // The lowest and highest quality. A lowest below the highest lets YouTube choose, and it stays near 360p.
  const range = () => {
    if (app.hidden) return ['tiny', 'tiny'];
    const own = chosen();
    if (app.metered && app.saveData) return own ? Array(2).fill(NAMES[Math.min(own, 720)] || 'hd720') : ['tiny', 'hd720'];
    if (own) return Array(2).fill(NAMES[own] || 'auto');
    return !app.metered && !slow && !music && location.pathname === '/watch' ? ['hd1080', 'hd1080'] : ['auto', 'auto'];
  };

  const apply = () => {
    const p = document.querySelector('#movie_player'), v = p?.querySelector('video');
    if (!app || !v || !p.setPlaybackQualityRange || (app.hidden && v.paused)) return;
    // Before this point YouTube takes the call and ignores it. The next event tries again.
    if (p.getPlaybackQuality() === 'unknown') return;
    let [low, high] = range();
    const key = [p.getVideoData?.().video_id, low, high].join();
    // YouTube goes back to its own choice for each video, sometimes after this has run.
    if (key === done && (!p.getPreferredQuality || p.getPreferredQuality() === high)) return;
    // With room to choose, YouTube keeps the quality it has: the small picture, or 1080p after a change to mobile data. A fixed quality replaces it at once.
    const limited = app.metered && app.saveData, big = (q) => /^h/.test(q) && q !== 'hd720';
    if (low !== high || high === 'auto') {
      if (limited && big(p.getPlaybackQuality())) low = high = 'hd720';
      else if (done.endsWith('tiny,tiny')) low = high = limited && big(before) ? 'hd720' : before;
    }
    done = key;
    // YouTube saves the call as the user's choice for every later video, so the real choice is put back.
    const saved = localStorage.getItem(STORE);
    const at = v.currentTime, id = p.getVideoData?.().video_id;
    p.setPlaybackQualityRange(low, high);
    // The change reloads the media, and in the first seconds YouTube forgets the position.
    if (at > 1) v.addEventListener('playing', () => { if (v.currentTime < at - 1 && p.getVideoData?.().video_id === id) p.seekTo(at, true); }, { once: true });
    if (saved === null) localStorage.removeItem(STORE); else localStorage.setItem(STORE, saved);
  };

  for (const type of ['loadedmetadata', 'playing']) {
    document.addEventListener(type, (e) => { if (e.target.closest?.('#movie_player')) { clearTimeout(stall); apply(); } }, true);
  }
  // 1080p does not adapt to a slow network by itself.
  document.addEventListener('waiting', (e) => {
    const v = e.target;
    if (!v.closest?.('#movie_player') || !done.endsWith('hd1080,hd1080') || chosen()) return;
    clearTimeout(stall);
    stall = setTimeout(() => { if (v.readyState < 3 && !v.paused) { slow = true; apply(); } }, 3000);
  }, true);

  window.__ytrSaver = (s) => {
    if (app && app.metered !== s.metered) slow = false;
    if (s.hidden && !app?.hidden) {
      const q = document.querySelector('#movie_player')?.getPlaybackQuality?.();
      if (Object.values(NAMES).includes(q) && q !== 'tiny') before = q;
    }
    // Each change can interrupt the sound for a moment, so a short look at another app changes nothing.
    clearTimeout(wait);
    if (s.hidden && app && !app.hidden) wait = setTimeout(() => { app = s; apply(); }, 10000);
    else { app = s; apply(); }
  };
})();
