// Your Stats: the panel that draws the summary from stats.rs. ui.js shows it on the desktop, android/src/stats.js on a phone.
(() => {
  const CSS = `
    :host { all: initial; display: inline-flex; align-items: center; gap: 4px; margin: 0 8px; flex: none;
      font: 500 14px Roboto, "Segoe UI", sans-serif; --fg: #0f0f0f; --bg: #fff; --soft: #0000000d; --line: #00000026; --on: #0f0f0f; --onfg: #fff; color: var(--fg); color-scheme: light; }
    :host([dark]) { --fg: #f1f1f1; --bg: #212121; --soft: #ffffff1a; --line: #ffffff33; --on: #f1f1f1; --onfg: #0f0f0f; color-scheme: dark; }
    * { box-sizing: border-box; font: inherit; color: inherit; }
    button { cursor: pointer; border: 0; background: none; }
    :focus-visible { outline: 2px solid #3ea6ff; outline-offset: 2px; }
    svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
    .btn-primary { height: 32px; padding: 0 12px; border-radius: 8px; background: var(--on); color: var(--onfg); font-weight: 600; }
    dialog { width: min(420px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto; padding: 24px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--fg); }
    dialog::backdrop { background: #0009; }
    .stats-dialog:focus { outline: none; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    h2 { margin: 0; font-size: 20px; font-weight: 700; }
    .box { height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); min-width: 128px; text-align: center; }
    .box:hover { background: var(--soft); }
    .stats-dialog { width: min(660px, calc(100vw - 32px)); }
    .tabs { display: inline-flex; padding: 3px; border-radius: 12px; background: var(--soft); margin-bottom: 14px; }
    .tabs button { height: 30px; padding: 0 14px; border-radius: 9px; font-weight: 600; }
    .tabs button[aria-selected=true] { background: var(--on); color: var(--onfg); }
    .hero { position: relative; overflow: hidden; display: flex; align-items: center; gap: 84px; min-height: 196px; padding: 20px; border-radius: 16px; background: #17141f; color: #fff; }
    .hero-back { position: absolute; inset: -30px; width: calc(100% + 60px); height: calc(100% + 60px); object-fit: cover; filter: blur(22px) brightness(.38); }
    .hero > :not(.hero-back) { position: relative; }
    .sleeve { width: 156px; flex: none; }
    .sleeve > .cover { position: relative; width: 156px; height: 156px; border-radius: 6px; box-shadow: 0 6px 20px #0008; }
    .sleeve .disc { position: absolute; left: 66px; top: 3px; width: 150px; height: 150px; }
    .hero[data-wide] { gap: 22px; }
    .hero[data-wide] .sleeve, .hero[data-wide] .sleeve > .cover { width: 250px; height: 141px; }
    .hero[data-wide] .disc { display: none; }
    .hero-kicker { font-weight: 700; }
    .hero-name { margin: 4px 0; font-size: 26px; line-height: 1.15; font-weight: 800; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .hero-text { min-width: 0; }
    .hero-meta { margin-top: 10px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .cover { display: grid; place-items: center; overflow: hidden; object-fit: cover; background: #3b3348; color: #fff; flex: none; }
    .cover svg { width: 40%; height: 40%; }
    /* A record: grooves, a shine, and a label in its own colour. */
    .disc { --vinyl: #15131a; --label: #ff8a5c; border-radius: 50%; display: grid; place-items: center; box-shadow: 0 3px 10px #0007;
      background: radial-gradient(#0000 0 34%, #0005 34.5% 35.5%, #0000 36% 42%, #0003 42.5% 43.5%, #0000 44% 52%, #0003 52.5% 53.5%, #0000 54% 61%, #0003 61.5% 62.5%, #0000 63%),
        conic-gradient(from 25deg, #fff0, #fff5 28deg, #fff0 62deg 180deg, #fff5 208deg, #fff0 242deg), var(--vinyl); }
    .disc-label { width: 48%; height: 48%; border-radius: 50%; display: grid; place-items: center; background: var(--label); color: #1d1024; font-weight: 800; }
    .kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 16px 0 4px; }
    .kpi + .kpi { border-left: 1px solid var(--line); padding-left: 18px; }
    .kpi-val { font-size: 28px; line-height: 1.1; font-weight: 800; font-variant-numeric: tabular-nums; margin-bottom: 4px; }
    .kpi-lbl { font-size: 13px; font-weight: 650; }
    .sec-title { margin: 22px 0 10px; font-size: 17px; font-weight: 800; }
    .rank-list { display: flex; flex-direction: column; gap: 6px; }
    .rank-item { position: relative; overflow: hidden; display: grid; grid-template-columns: 20px auto minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 8px 14px 8px 10px; border-radius: 10px; background: var(--soft); }
    .rank-item > .cover { width: 48px; height: 48px; border-radius: 4px; }
    .rank-num { font-size: 16px; font-weight: 800; text-align: center; font-variant-numeric: tabular-nums; }
    .rank-name { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rank-sub { margin-top: 2px; font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rank-bar { height: 5px; border-radius: 3px; background: var(--line); overflow: hidden; }
    .rank-item .rank-bar { position: absolute; inset: auto 0 0; height: 3px; border-radius: 0; background: none; }
    .rank-fill { height: 100%; border-radius: inherit; background: var(--accent, #d92b3a); }
    .rank-meta { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
    .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 12px; }
    .tile-pic { position: relative; }
    .tile-pic > .cover { width: 100%; height: auto; aspect-ratio: 16 / 9; border-radius: 10px; }
    .tile-num { position: absolute; left: 8px; top: 8px; min-width: 28px; height: 28px; padding: 0 8px; border-radius: 8px; display: grid; place-items: center; background: #15131a; color: #fff; font-weight: 800; }
    .tile .rank-name { margin-top: 8px; }
    .faces { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; }
    .face { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; text-align: center; }
    .face > .cover { border-radius: 50%; width: var(--size); height: auto; max-width: 100%; aspect-ratio: 1; box-shadow: 0 0 0 3px var(--bg), 0 0 0 5px var(--line); }
    .face:first-child > .cover { box-shadow: 0 0 0 3px var(--bg), 0 0 0 6px var(--accent, #d92b3a); }
    .face .rank-name { width: 100%; margin-top: 12px; }
    .mosaic { display: flex; flex-direction: column; gap: 6px; }
    .mosaic-row { display: flex; gap: 6px; }
    .genre { min-width: 112px; padding: 12px; border-radius: 10px; color: #1d1024; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
    .genre-name { font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
    .genre-share { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .ask { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px; border-radius: 10px; background: var(--soft); font-weight: 600; }
    .ask button { flex: none; }
    .next { display: flex; align-items: center; gap: 20px; padding: 18px; border-radius: 16px; background: var(--soft); }
    .next > .disc-wrap { width: 112px; }
    .next-main { flex: 1; min-width: 0; }
    .next-name { margin: 4px 0 2px; font-size: 24px; line-height: 1.15; font-weight: 800; }
    .next .rank-bar { height: 8px; margin: 12px 0 6px; border-radius: 4px; }
    .ach-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px 12px; }
    .ach { display: flex; flex-direction: column; align-items: center; text-align: center; }
    .disc-wrap { width: 96px; flex: none; }
    .disc-wrap > .disc { width: 100%; aspect-ratio: 1; }
    .ach .disc { transition: transform .9s cubic-bezier(.2, .8, .3, 1); }
    .ach:hover .disc { transform: rotate(360deg); }
    .disc .disc-label { font-size: 15px; }
    .next .disc-label { font-size: 18px; }
    /* Not collected yet: an empty groove that fills up like a progress ring. */
    .disc[data-locked] { box-shadow: none; background: conic-gradient(var(--accent, #d92b3a) var(--pct), var(--line) 0); }
    .disc[data-locked] .disc-label { width: calc(100% - 12px); height: calc(100% - 12px); background: var(--bg); color: var(--fg); }
    .ach-title { margin-top: 10px; font-weight: 800; }
    .ach-desc { margin-top: 2px; font-size: 13px; line-height: 1.3; font-weight: 600; }
    @media (max-width: 600px) { .ach-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .hero, .hero[data-wide] { flex-direction: column; align-items: flex-start; gap: 16px; } .faces { flex-wrap: wrap; justify-content: center; } .face { flex: 0 0 30%; } }
    @media (prefers-reduced-motion: reduce) { .ach .disc { transition: none; } .ach:hover .disc { transform: none; } }
    .stats-foot { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--line); }
    .btn-danger { height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e5485d; color: var(--fg); font-weight: 600; }
    .btn-danger:hover { background: #e5485d; color: #fff; }
    /* A phone: everything that takes a touch is at least 44px high. */
    @media (max-width: 600px) { .stats-dialog { width: calc(100vw - 16px); max-width: none; max-height: calc(100vh - 16px); padding: 16px; }
      .stats-dialog .box, .stats-dialog .btn-primary, .stats-dialog .btn-danger, .tabs button { height: 44px; } .tabs { display: flex; } .tabs button { flex: 1 1 auto; padding: 0 8px; }
      .mosaic-row { flex-wrap: wrap; height: auto !important; } .genre { min-width: 96px; min-height: 88px; } }`;
  const NOTE = 'M12 3v10.6A4 4 0 1 0 14 17V7h4V3z';

  // YouTube enforces Trusted Types, so everything is built without innerHTML.
  const el = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };
  const icon = (d) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  };
  const fmtDuration = (secs) => {
    const s = Math.max(0, Math.floor(secs || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  };
  const fmtAchProgress = (a) => {
    if (a.unit === 'hours') {
      const curH = Math.floor((a.current || 0) / 3600);
      const tgtH = Math.floor((a.target || 1) / 3600);
      return a.current < 3600 ? `${fmtDuration(a.current)} / ${tgtH}h` : `${curH}h / ${tgtH}h`;
    }
    return `${a.current || 0} / ${a.target || 1}`;
  };
  const times = (x) => `${x.plays}x · ${fmtDuration(x.seconds)}`;
  // The page's servers resize covers by address. Of the video thumbnails, mqdefault is the one without black bars.
  const picture = (src, size) => {
    const blank = () => el('div', { className: 'cover' }, icon(NOTE));
    if (!src) return blank();
    const img = el('img', { className: 'cover', alt: '', decoding: 'async', src: src.replace(/=w\d+-h\d+/, `=w${size}-h${size}`).replace(/=s\d+/, `=s${size}`).replace(/\/(?:hq|sd|maxres)default\.jpg.*$/, '/mqdefault.jpg') });
    img.onerror = () => (img.className === 'cover' ? img.replaceWith(blank()) : img.remove());
    return img;
  };
  const SLEEVES = ['#ff8a5c', '#ffd166', '#5ad1b5', '#8ecbff', '#ff9ecb', '#c9b6ff'];
  const disc = (text, vinyl, sleeve) => {
    const d = el('div', { className: 'disc' }, el('span', { className: 'disc-label' }, text));
    if (vinyl) d.style.setProperty('--vinyl', vinyl);
    if (sleeve) d.style.setProperty('--label', sleeve);
    return d;
  };
  const bar = (share) => {
    const fill = el('div', { className: 'rank-fill' });
    fill.style.width = `${Math.round(Math.min(1, share) * 100)}%`;
    return el('div', { className: 'rank-bar' }, fill);
  };
  // Tiles sized by listening time. Up to three share one row, otherwise the two biggest get their own.
  const mosaic = (all) => {
    const total = all.reduce((n, g) => n + g.seconds, 0);
    const list = all.slice(0, 6);
    if (all.length > 6) list.splice(5, 1, { name: 'Other', seconds: all.slice(5).reduce((n, g) => n + g.seconds, 0) });
    const rows = list.length > 3 ? [list.slice(0, 2), list.slice(2)] : [list];
    return el('div', { className: 'mosaic' }, ...rows.map((row, r) => {
      const line = el('div', { className: 'mosaic-row' }, ...row.map((g, i) => {
        const tile = el('div', { className: 'genre' }, el('div', { className: 'genre-name' }, g.name),
          el('div', { className: 'genre-share' }, `${Math.max(1, Math.round((g.seconds / total) * 100))}%`));
        tile.style.flex = `${g.seconds} 1 0`;
        tile.style.background = SLEEVES[r * 2 + i];
        return tile;
      }));
      line.style.height = r ? '88px' : '112px';
      return line;
    }));
  };
  const VINYLS = ['#e4572e', '#1f8a70', '#2f6fde', '#8a4fd3', '#d6336c', '#0b7a8a'];
  const LABELS = { first_play: '1st', hours_1: '1h', hours_10: '10h', hours_50: '50h', hours_100: '100h', hours_500: '500h',
    plays_100: '100', plays_1000: '1K', artists_25: '25', repeat_10: '10x', sessions_20: '20' };
  const achievements = (list) => {
    const share = (a) => (a.current || 0) / Math.max(1, a.target || 1);
    const record = (a) => {
      const i = list.indexOf(a);
      const d = disc(LABELS[a.id], VINYLS[i % VINYLS.length], SLEEVES[(i + 1) % SLEEVES.length]);
      if (!a.unlocked) {
        d.setAttribute('data-locked', '');
        d.style.setProperty('--pct', `${Math.round(share(a) * 100)}%`);
      }
      return el('div', { className: 'disc-wrap' }, d);
    };
    const next = list.filter((a) => !a.unlocked).sort((a, b) => share(b) - share(a))[0];
    return [
      ...(next ? [el('div', { className: 'next' }, record(next), el('div', { className: 'next-main' },
        el('div', { className: 'hero-kicker' }, 'Next record'),
        el('div', { className: 'next-name' }, next.title),
        el('div', {}, next.desc), bar(share(next)),
        el('div', { className: 'rank-meta' }, fmtAchProgress(next))))] : []),
      el('h3', { className: 'sec-title' }, `${list.filter((a) => a.unlocked).length} of ${list.length} records collected`),
      el('div', { className: 'ach-grid' }, ...list.map((a) => el('div', { className: 'ach' }, record(a),
        el('div', { className: 'ach-title' }, a.title),
        el('div', { className: 'ach-desc' }, a.unlocked ? 'Collected' : fmtAchProgress(a))))),
    ];
  };

  // Looks up pictures that were not recorded, without the account, so nothing lands in the user's search history.
  const all = (o, key) => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => (k === key ? [v] : all(v, key))) : []);
  const text = (t) => t?.runs?.map((r) => r.text).join('') || '';
  const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const same = (a, b) => plain(a) === plain(b);
  const VIDEOS = { clientName: 'WEB', clientVersion: '2.20260101.00.00', hl: 'en' };
  const MUSIC = { clientName: 'WEB_REMIX', clientVersion: '1.20260101.01.00', hl: 'en' };
  const ask = async (path, client, body) => (await fetch(`/youtubei/v1/${path}?prettyPrint=false`, {
    method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ context: { client }, ...body }),
  })).json();
  // The params are YouTube Music's filters for songs and for artists.
  const musicPicture = async (query, params, matches) => {
    const rows = all(await ask('search', MUSIC, { query, params }), 'musicResponsiveListItemRenderer');
    const column = (row, i) => text(row.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer.text);
    return rows.find((row) => matches(column(row, 0), column(row, 1)))?.thumbnail?.musicThumbnailRenderer?.thumbnail.thumbnails.at(-1).url;
  };
  const cover = async ({ music, title, artist }) => {
    const query = `${title} ${artist}`;
    if (music) return musicPicture(query, 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', (name, by) => same(name, title) && same(by.split(' • ')[0], artist));
    const video = all(await ask('search', VIDEOS, { query, params: 'EgIQAQ==' }), 'videoRenderer').find((v) => same(text(v.title), title) && same(text(v.ownerText), artist));
    return video && `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`;
  };
  // Channels can share a name, so theirs comes from a video of the channel.
  const face = async ({ music, name, cover }) => {
    if (music) return musicPicture(name, 'EgWKAQIgAWoKEAkQBRAKEAMQBA==', (artist) => same(artist, name));
    const videoId = cover.match(/\/vi(?:_webp)?\/([\w-]{11})\//)?.[1];
    const owner = videoId && all(await ask('next', VIDEOS, { videoId }), 'videoOwnerRenderer')[0];
    return owner && same(text(owner.title), name) ? owner.thumbnail?.thumbnails.at(-1).url : null;
  };
  const searched = new Set();
  const findPictures = async (data) => {
    const look = async (find, list) => {
      const fresh = list.filter((x) => !searched.has(JSON.stringify(x)));
      for (const x of fresh) searched.add(JSON.stringify(x));
      return (await Promise.all(fresh.map(async (x) => ({ ...x, art: await find(x).catch(() => null) })))).filter((x) => x.art);
    };
    const kinds = [[true, data.music], [false, data.video]];
    const [covers, faces] = await Promise.all([
      look(cover, kinds.flatMap(([music, b]) => b.coverless.map((t) => ({ music, title: t.title, artist: t.artist })))),
      look(face, kinds.flatMap(([music, b]) => b.topArtists.filter((a) => !a.art).map((a) => ({ music, name: a.name, cover: music ? '' : a.cover })))),
    ]);
    return { covers, faces };
  };

  // Returns the dialog for the caller's shadow root. The numbers arrive later through __ytrStats.
  const build = ({ music, clear, keep, genresOn, showGenres }) => {
    let statsTab = music ? 'music' : 'video', statsData, clearArmed = false;
    const statsBody = el('div', {});
    const disarm = () => {
      clearArmed = false;
      clearBtn.textContent = 'Clear data';
    };
    const clearBtn = el('button', { type: 'button', className: 'btn-danger', onclick: () => {
      if (clearArmed) {
        disarm();
        return clear();
      }
      clearArmed = true;
      clearBtn.textContent = 'Confirm clear';
    } }, 'Clear data');
    const dialog = el('dialog', { className: 'stats-dialog', autofocus: true, 'aria-label': 'Your Stats', onclose: disarm },
      el('header', {}, el('h2', {}, 'Your Stats'), el('button', { type: 'button', className: 'box', onclick: () => dialog.close() }, 'Close')),
      statsBody,
      el('div', { className: 'stats-foot' }, el('span', {}, 'Stored locally on this device'), clearBtn));
    const renderStats = () => {
      statsBody.replaceChildren();
      const tabs = el('div', { className: 'tabs', role: 'tablist' },
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(statsTab === 'music'), onclick: () => { statsTab = 'music'; renderStats(); } }, 'Music'),
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(statsTab === 'video'), onclick: () => { statsTab = 'video'; renderStats(); } }, 'Videos'),
        el('button', { type: 'button', role: 'tab', 'aria-selected': String(statsTab === 'achievements'), onclick: () => { statsTab = 'achievements'; renderStats(); } }, 'Achievements'));

      if (statsTab === 'achievements') return statsBody.append(tabs, ...achievements(statsData?.achievements || []));
      const isMusic = statsTab === 'music';
      const b = statsData?.[statsTab];
      if (!b?.topTracks.length) return statsBody.append(tabs, el('p', {}, 'Play for at least 30 seconds to see stats here.'));

      const [first, ...rest] = b.topTracks;
      const back = picture(first.art, 60);
      back.className = 'hero-back';
      const hero = el('div', { className: 'hero' },
        ...(back.localName === 'img' ? [back] : []),
        el('div', { className: 'sleeve' }, disc(''), picture(first.art, 320)),
        el('div', { className: 'hero-text' },
          el('div', { className: 'hero-kicker' }, isMusic ? 'Most played song' : 'Most watched video'),
          el('div', { className: 'hero-name' }, first.title),
          el('div', {}, first.artist),
          el('div', { className: 'hero-meta' }, times(first))));
      hero.toggleAttribute('data-wide', !isMusic);
      const kpi = (value, name) => el('div', { className: 'kpi' }, el('div', { className: 'kpi-val' }, value), el('div', { className: 'kpi-lbl' }, name));
      const title = (text) => el('h3', { className: 'sec-title' }, text);
      const songs = () => el('div', { className: 'rank-list' }, ...rest.map((t, i) => el('div', { className: 'rank-item' },
        el('span', { className: 'rank-num' }, String(i + 2)),
        picture(t.art, 120),
        el('div', {}, el('div', { className: 'rank-name' }, t.title), el('div', { className: 'rank-sub' }, t.artist)),
        el('span', { className: 'rank-meta' }, times(t)),
        bar(t.seconds / Math.max(...b.topTracks.map((x) => x.seconds))))));
      const videos = () => el('div', { className: 'tiles' }, ...rest.map((t, i) => el('div', { className: 'tile' },
        el('div', { className: 'tile-pic' }, picture(t.art, 320), el('span', { className: 'tile-num' }, String(i + 2))),
        el('div', { className: 'rank-name' }, t.title),
        el('div', { className: 'rank-sub' }, `${t.artist} · ${times(t)}`))));
      const faces = el('div', { className: 'faces' }, ...b.topArtists.map((a, i) => {
        const pic = picture(a.art || (isMusic && a.cover), 240);
        pic.style.setProperty('--size', `${116 - i * 14}px`);
        return el('div', { className: 'face' }, pic, el('div', { className: 'rank-name' }, a.name), el('div', { className: 'rank-sub' }, times(a)));
      }));
      const genreBox = () => {
        if (b.genres.length) return mosaic(b.genres);
        if (!isMusic) return null;
        if (genresOn()) return el('p', {}, 'Genres appear here as soon as they are found.');
        return el('div', { className: 'ask' }, el('span', {}, 'Finding genres sends artist names to the iTunes catalog.'),
          el('button', { type: 'button', className: 'btn-primary', onclick: () => {
            showGenres();
            renderStats();
          } }, 'Show genres'));
      };
      const genreRow = genreBox();
      statsBody.append(tabs, hero,
        el('div', { className: 'kpis' },
          kpi(fmtDuration(b.seconds), isMusic ? 'Listening time' : 'Watch time'),
          kpi(String(b.plays || 0), 'Total plays'),
          kpi(fmtDuration(b.avgSession), 'Avg. session')),
        ...(rest.length ? [title(isMusic ? 'Top songs' : 'Top videos'), isMusic ? songs() : videos()] : []),
        title(isMusic ? 'Top artists' : 'Top channels'), faces,
        ...(genreRow ? [title(isMusic ? 'Top genres' : 'Top categories'), genreRow] : []));
    };
    window.__ytrStats = async (data) => {
      statsData = data;
      renderStats();
      const found = await findPictures(data);
      if (found.covers.length || found.faces.length) keep(found);
    };
    const open = () => {
      renderStats();
      dialog.showModal();
    };
    return { dialog, open };
  };
  window.__ytrStatsPanel = { CSS, NOTE, el, icon, build };
})();
