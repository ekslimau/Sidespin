// Fresher autoplay for YouTube Music. YouTube chooses the songs; this only takes out what was just heard,
// what was skipped lately, and other versions of a song that is already in the list. Off by default.
// The history stays in this browser profile and is sent nowhere.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const HOUR = 3600e3, KEEP = 24 * HOUR, KEEP_SKIPPED = 14 * 24 * HOUR, MAX = 400, LEAVE = 8;
  let on = false, current = null, timer;

  const read = () => { try { return JSON.parse(localStorage.getItem('ytr-heard')) || {}; } catch { return {}; } };
  // "Song (Live) [Remix] feat. X" and "Song - Remastered 2011" count as "song".
  const plain = (t) => t.toLowerCase().replace(/\s*[([].*$|\s+(feat|ft)\.?\s.*$|\s+-\s+.*(remaster|live|remix|version|edit).*$/g, '').trim();
  const key = (title, artist) => `${plain(title)}|${artist.toLowerCase().split(/,|&| x | and |•/)[0].trim()}`;

  const remember = (song, until) => {
    const now = Date.now();
    const heard = Object.entries({ ...read(), [song]: until }).filter(([, t]) => t > now).sort((a, b) => b[1] - a[1]).slice(0, MAX);
    localStorage.setItem('ytr-heard', JSON.stringify(Object.fromEntries(heard)));
  };

  const text = (t) => t?.simpleText || t?.runs?.map((r) => r.text).join('') || '';
  // Which positions of the automatic list to take out. Songs the user added are in another list and stay.
  window.__ytrStale = (songs, heard, playing, now) => {
    const seen = new Set([playing]);
    const stale = [];
    songs.forEach((s, i) => {
      if (seen.has(s) || heard[s] > now) stale.push(i);
      seen.add(s);
    });
    return stale.slice(0, Math.max(0, songs.length - LEAVE));
  };

  const clean = () => {
    if (!on || !current) return;
    try {
      const { store } = document.querySelector('ytmusic-player-queue').queue;
      const redux = store.getState ? store : store.store;
      const items = redux.getState().queue.automixItems;
      const songs = items.map((x) => {
        const r = x.playlistPanelVideoRenderer || x.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
        return r ? key(text(r.title), text(r.shortBylineText || r.longBylineText)) : '';
      });
      if (songs.includes('')) return;
      for (const i of window.__ytrStale(songs, read(), current.song, Date.now()).reverse()) redux.dispatch({ type: 'REMOVE_AUTOMIX_ITEM', payload: i });
    } catch {
      // YouTube changed its queue: its own order stays.
    }
  };

  const track = () => {
    const p = document.querySelector('#movie_player');
    const d = p?.getVideoData?.();
    if (!on || !d?.video_id || !d.title) return;
    if (d.video_id !== current?.id) {
      // Leaving within 30 seconds means "not this one".
      if (current) remember(current.song, Date.now() + (current.at < 30 && current.long ? KEEP_SKIPPED : KEEP));
      current = { id: d.video_id, song: key(d.title, d.author || ''), at: 0, long: false };
    }
    clearTimeout(timer);
    timer = setTimeout(clean, 2500);
  };
  document.addEventListener('timeupdate', (e) => {
    if (current && e.target.closest?.('#movie_player') && document.querySelector('#movie_player').getVideoData?.().video_id === current.id) {
      current.at = Math.max(current.at, e.target.currentTime);
      current.long = e.target.duration > 60;
    }
  }, true);
  document.addEventListener('playing', (e) => e.target.closest?.('#movie_player') && setTimeout(track, 300), true);
  addEventListener('pagehide', () => on && current?.at >= 30 && remember(current.song, Date.now() + KEEP));
  window.__ytrOnPageSettings?.((s) => { on = !!s?.freshAutoplay; track(); });
})();
