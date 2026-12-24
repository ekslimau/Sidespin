// Autoplay that learns, for YouTube Music. Songs that are played to the end raise their artist, songs that are left
// early lower them, and both fade with time. YouTube's automatic list is then put in that order, without what was
// just heard or skipped. Every fifth song comes from the mix of a favourite song, so new music keeps coming in.
// What it learned stays in this browser profile and is sent nowhere.
(() => {
  if (location.hostname !== 'music.youtube.com') return;
  const HOUR = 3600e3, DAY = 24 * HOUR, KEEP = DAY, KEEP_SKIPPED = 14 * DAY, HALF_LIFE = 45 * DAY, MAX = 400, LEAVE = 8, LIST = 50;
  let on = false, current = null, timer, ranked = new Set(), mixed = '';

  const read = (name) => { try { return JSON.parse(localStorage.getItem(name)) || {}; } catch { return {}; } };
  // "Song (Live) [Remix] feat. X" and "Song - Remastered 2011" count as "song".
  const plain = (t) => t.toLowerCase().replace(/\s*[([].*$|\s+(feat|ft)\.?\s.*$|\s+-\s+.*(remaster|live|remix|version|edit).*$/g, '').trim();
  const first = (artist) => artist.toLowerCase().split(/,|&| x | and |•/)[0].trim();
  const key = (title, artist) => `${plain(title)}|${first(artist)}`;
  const faded = ([score, at], now) => score * 0.5 ** ((now - at) / HALF_LIFE);

  const remember = (song, until) => {
    const now = Date.now();
    const heard = Object.entries({ ...read('ytr-heard'), [song]: until }).filter(([, t]) => t > now).sort((a, b) => b[1] - a[1]).slice(0, MAX);
    localStorage.setItem('ytr-heard', JSON.stringify(Object.fromEntries(heard)));
  };
  const learn = (song, value) => {
    const now = Date.now(), { artists = {}, songs = {} } = read('ytr-taste');
    const add = (table, name, ...more) => { table[name] = [+((table[name] ? faded(table[name], now) : 0) + value).toFixed(3), now, ...more]; };
    add(artists, song.song.split('|')[1]);
    add(songs, song.song, song.id);
    // The strongest opinions are kept, liked or not.
    const keep = (table) => Object.fromEntries(Object.entries(table).sort((a, b) => Math.abs(faded(b[1], now)) - Math.abs(faded(a[1], now))).slice(0, MAX));
    localStorage.setItem('ytr-taste', JSON.stringify({ artists: keep(artists), songs: keep(songs) }));
  };
  const leave = (song) => {
    const skipped = song.long && song.at < 30;
    remember(song.song, Date.now() + (skipped ? KEEP_SKIPPED : KEEP));
    const share = song.at / (song.length || Infinity);
    learn(song, skipped ? -1 : share >= 0.7 ? 1 : share < 0.35 ? -0.4 : 0.3);
  };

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

  // The new order. `songs` are { song, mix, both }: mix 0 is the list for the song that plays, higher ones belong to
  // favourites, and `both` means that a song is in more than one of them, which speaks for it.
  window.__ytrRank = (songs, taste, now) => {
    const artists = taste.artists || {}, known = taste.songs || {};
    const pool = songs.map((s, i) => {
      const artist = s.song.split('|')[1];
      const like = (e) => (e ? Math.tanh(faded(e, now)) : 0);
      return { i, artist, other: s.mix > 0, fresh: !artists[artist], score: 1 - i / songs.length + like(artists[artist]) + 0.5 * like(known[s.song]) + (s.both ? 0.5 : 0) };
    }).sort((a, b) => b.score - a.score);
    const order = [], recent = [];
    while (pool.length) {
      const spread = (s) => !recent.includes(s.artist);
      const guest = order.length % 5 === 4;
      const at = [(s) => spread(s) && (guest ? s.other || s.fresh : !s.other), spread, () => true].map((f) => pool.findIndex(f)).find((n) => n >= 0);
      const [s] = pool.splice(at, 1);
      order.push(s.i);
      recent.push(s.artist);
      if (recent.length > 3) recent.shift();
    }
    return order;
  };

  const text = (t) => t?.simpleText || t?.runs?.map((r) => r.text).join('') || '';
  const panel = (x) => x.playlistPanelVideoRenderer || x.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
  const songOf = (x) => { const r = panel(x); return r ? key(text(r.title), text(r.shortBylineText || r.longBylineText)) : ''; };

  // The mixes of up to two favourite songs.
  const favourites = async () => {
    const now = Date.now(), chosen = [];
    for (const [song, e] of Object.entries(read('ytr-taste').songs || {}).sort((a, b) => faded(b[1], now) - faded(a[1], now))) {
      if (faded(e, now) < 0.8 || chosen.length === 2) break;
      if (song !== current.song && !chosen.some((c) => c.song.split('|')[1] === song.split('|')[1])) chosen.push({ song, id: e[2] });
    }
    const lists = await Promise.all(chosen.map(async ({ id }) => {
      const r = await document.querySelector('ytmusic-app').networkManager.fetch('/next', { videoId: id, playlistId: `RDAMVM${id}`, isAudioOnly: true, enablePersistentPlaylistPanel: true });
      const tab = r.contents.singleColumnMusicWatchNextResultsRenderer.tabbedRenderer.watchNextTabbedResultsRenderer.tabs[0].tabRenderer;
      return tab.content.musicQueueRenderer.content.playlistPanelRenderer.contents.filter(panel);
    }));
    for (const x of lists.flat()) delete panel(x).selected;
    return lists;
  };

  const clean = async () => {
    if (!on || !current) return;
    try {
      const redux = window.__ytrQueue();
      const state = () => redux.getState().queue;
      // The list also holds what was already played from it.
      const past = () => Math.max(0, state().selectedItemIndex - state().items.length + 1);
      const id = current.id;
      const start = state().automixItems[0];
      // A chip such as Discover or Deep cuts is a wish of its own. Only repeats are taken out then.
      const chips = state().steeringChips?.chipCloudRenderer?.chips || [];
      const free = !chips.some((c, i) => i && c.chipCloudChipRenderer?.isSelected);
      const queue = panel(state().items[0] || {})?.videoId || '';
      const extra = free && queue !== mixed ? await favourites().catch(() => []) : [];
      if (current?.id !== id || state().automixItems[0] !== start) return;
      mixed = queue;

      const done = state().automixItems.slice(0, past()), ahead = state().automixItems.slice(past());
      if (!ahead.length || ahead.some((x) => !songOf(x))) return;
      const mixes = [ahead, ...extra].map((l) => new Set(l.map(songOf)));
      const all = [...ahead.map((x) => ({ x, mix: 0 })), ...extra.flatMap((l, n) => l.map((x) => ({ x, mix: n + 1 })))]
        .map((s) => ({ ...s, song: songOf(s.x) })).map((s) => ({ ...s, both: mixes.filter((m) => m.has(s.song)).length > 1 }));
      const stale = new Set(window.__ytrStale(all.map((s) => s.song), read('ytr-heard'), current.song, Date.now()));
      const left = all.filter((_, i) => !stale.has(i));
      const isNew = left.some((s) => !ranked.has(panel(s.x).videoId));
      if (!stale.size && !(free && isNew)) return;
      const order = free && isNew ? window.__ytrRank(left, read('ytr-taste'), Date.now()).slice(0, Math.max(ahead.length, LIST)) : left.map((_, i) => i);
      const automixItems = [...done, ...order.map((i) => left[i].x)];
      ranked = new Set(automixItems.map((x) => panel(x)?.videoId));
      redux.dispatch({ type: 'REPLACE_AUTOMIX_ITEMS', payload: { automixItems, nextQueueItemId: state().nextQueueItemId, shouldAssignIds: true } });
    } catch {
      // YouTube changed its queue: its own order stays.
    }
  };

  const track = () => {
    const p = document.querySelector('#movie_player');
    const d = p?.getVideoData?.();
    if (!on || !d?.video_id || !d.title) return;
    if (d.video_id !== current?.id) {
      if (current) leave(current);
      current = { id: d.video_id, song: key(d.title, d.author || ''), at: 0, long: false };
    }
    clearTimeout(timer);
    timer = setTimeout(clean, 2500);
  };
  document.addEventListener('timeupdate', (e) => {
    if (current && e.target.closest?.('#movie_player') && document.querySelector('#movie_player').getVideoData?.().video_id === current.id) {
      current.at = Math.max(current.at, e.target.currentTime);
      current.length = e.target.duration;
      current.long = e.target.duration > 60;
    }
  }, true);
  document.addEventListener('playing', (e) => e.target.closest?.('#movie_player') && setTimeout(track, 300), true);
  // Closing the app in the first seconds says nothing about the song.
  addEventListener('pagehide', () => { if (on && current?.at >= 30) leave(current); });
  window.__ytrOnPageSettings?.((s) => { on = !!s?.freshAutoplay; track(); });
})();
