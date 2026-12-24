// The service switch and the settings panel, placed in YouTube's own top bar.
(() => {
  const music = location.hostname === 'music.youtube.com';
  if (!music && location.hostname !== 'www.youtube.com') return;
  const send = (m) => window.ipc.postMessage(JSON.stringify(m));

  // The looks come from store.js, spotify.js and youtube.js. The choice lives in localStorage, not in settings.json,
  // so it is known before the first paint.
  const looks = window.__ytrLooks;
  let look = localStorage.getItem('ytr-look');
  if (look !== 'original' && !looks[look]) look = music ? 'store' : 'seasonal';
  const useLook = (id) => {
    look = id;
    for (const [name, l] of Object.entries(looks)) l.sheet.disabled = name !== id;
    document.documentElement?.setAttribute('ytr-look', id);
    window.__ytrFonts.apply(id);
    window.__ytrHome?.();
    window.__ytrCover?.();
  };
  useLook(look);
  // The page's root element does not exist yet at this point.
  document.addEventListener('DOMContentLoaded', () => { document.documentElement.setAttribute('ytr-look', look); window.__ytrFonts.apply(look); });
  document.adoptedStyleSheets.push(...Object.values(looks).map((l) => l.sheet));

  const CSS = `
    :host { all: initial; display: inline-flex; align-items: center; gap: 4px; margin: 0 8px; flex: none;
      font: 500 14px Roboto, "Segoe UI", sans-serif; --fg: #0f0f0f; --bg: #fff; --soft: #0000000d; --line: #00000026; --on: #0f0f0f; --onfg: #fff; color: var(--fg); color-scheme: light; }
    :host([dark]) { --fg: #f1f1f1; --bg: #212121; --soft: #ffffff1a; --line: #ffffff33; --on: #f1f1f1; --onfg: #0f0f0f; color-scheme: dark; }
    * { box-sizing: border-box; font: inherit; color: inherit; }
    button { cursor: pointer; border: 0; background: none; }
    :focus-visible { outline: 2px solid #3ea6ff; outline-offset: 2px; }
    .switch { display: inline-flex; padding: 3px; border-radius: var(--round, 20px); background: var(--soft); }
    .switch button { height: 30px; padding: 0 12px; border-radius: var(--round, 15px); display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
    .switch button:hover, .gear:hover { background: var(--soft); }
    .switch [aria-current=true] { background: var(--on); color: var(--onfg); }
    svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
    .gear { position: relative; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; }
    .gear[data-update]::after { content: ""; position: absolute; top: 6px; right: 6px; width: 9px; height: 9px; border-radius: 50%;
      background: var(--accent, #d92b3a); box-shadow: 0 0 0 2px var(--bg); }
    .update { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; margin-bottom: 12px;
      border-radius: 12px; background: var(--soft); border: 1px solid var(--accent, #d92b3a); }
    .update[hidden] { display: none; }
    .update-actions { display: flex; gap: 8px; flex: none; }
    .btn-primary { height: 32px; padding: 0 12px; border-radius: 8px; background: var(--on); color: var(--onfg); font-weight: 600; }
    .btn-secondary { height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--line); }
    .btn-secondary:hover { background: var(--soft); }
    .inline { display: inline-flex; align-items: center; gap: 8px; }
    input[type=range] { width: 120px; height: auto; }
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
    @media (max-width: 1000px) { .switch span { display: none; } .switch button { padding: 0 9px; } }
    @media (max-width: 700px) { :host { position: fixed; right: 16px; top: calc(100vh - 136px); z-index: 3000; margin: 0; padding: 4px; border-radius: 24px; background: var(--bg); box-shadow: 0 0 0 1px var(--line); } }
    dialog { width: min(420px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto; padding: 24px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--fg); }
    dialog::backdrop { background: #0009; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    h2 { margin: 0; font-size: 20px; font-weight: 700; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 52px; border-top: 1px solid var(--line); }
    .row[hidden] { display: none; }
    .box { height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); min-width: 128px; text-align: center; }
    .box:hover { background: var(--soft); }
    .box[aria-pressed=true] { border-color: #3ea6ff; }
    input { width: 20px; height: 20px; accent-color: var(--accent, #d92b3a); cursor: pointer; }
    [role=status] { min-height: 20px; margin: 12px 0 0; }`;
  const PLAY = 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm6 3.5v7l6-3.5z';
  const NOTE = 'M12 3v10.6A4 4 0 1 0 14 17V7h4V3z';
  const GEAR = 'M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.2h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z';
  const CHART = 'M4 19h16v2H4zm2-7h3v6H6zm5-5h3v11h-3zm5-4h3v15h-3z';
  const ACTIONS = { youtube: 'Open YouTube', music: 'Open YouTube Music', discord: 'Discord status on or off' };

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
  const NAMES = { 33: 'Page Up', 34: 'Page Down', 35: 'End', 36: 'Home', 37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down',
    186: ';', 187: '=', 188: ',', 189: '-', 190: '.', 191: '/', 192: '`', 219: '[', 220: '\\', 221: ']', 222: "'" };
  const label = ({ mods, vk }) => [mods & 1 && 'Ctrl', mods & 2 && 'Alt', mods & 4 && 'Shift',
    vk >= 112 && vk <= 135 ? 'F' + (vk - 111) : NAMES[vk] ?? String.fromCharCode(vk)].filter(Boolean).join(' + ');

  let host, dialog, statsDialog, statsBody, statsTab = music ? 'music' : 'video', statsData, clearArmed = false, statsClearBtn;
  let genres, theme, discord, closeToTray, sponsorBlock, syncedLyrics, freshAutoplay, timedComments, smoothFade, audioQuality, highOpt, dynamicColor, season, bgDim, bgClear, statsEnabled, note, settings, recording, gear, updateBanner, updateText, updateInfo, customBgData, shownBg = '';
  const boxes = {};
  const bgSheet = new CSSStyleSheet();
  document.adoptedStyleSheets.push(bgSheet);
  const BG_RE = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
  const renderCustomBg = () => {
    const valid = typeof customBgData === 'string' && BG_RE.test(customBgData);
    if (bgClear) bgClear.hidden = !valid;
    const bg = valid ? `${settings?.bgDim} ${customBgData}` : '';
    if (bg === shownBg) return;
    shownBg = bg;
    document.documentElement.toggleAttribute('data-ytr-bg', valid);
    if (!valid) {
      bgSheet.replaceSync('');
      return;
    }
    const dim = ((settings?.bgDim ?? 72) / 100).toFixed(2);
    const lightDim = Math.min(0.92, (settings?.bgDim ?? 72) / 100 + 0.1).toFixed(2);
    bgSheet.replaceSync(`
      html[data-ytr-bg] body::before {
        content: "" !important; position: fixed !important; inset: 0 !important; z-index: -1 !important; pointer-events: none !important;
        background: linear-gradient(rgba(14, 14, 16, ${dim}), rgba(14, 14, 16, ${dim})), url("${customBgData}") center / cover no-repeat !important;
      }
      html[data-ytr-bg][light] body::before {
        background: linear-gradient(rgba(250, 250, 252, ${lightDim}), rgba(250, 250, 252, ${lightDim})), url("${customBgData}") center / cover no-repeat !important;
      }
      html[data-ytr-bg] body, html[data-ytr-bg] ytd-app, html[data-ytr-bg] ytmusic-app, html[data-ytr-bg] ytmusic-app-layout {
        background: transparent !important;
      }
      html[data-ytr-bg] ytmusic-browse-response .background-gradient {
        background: linear-gradient(rgba(18, 18, 18, 0.35), rgba(18, 18, 18, 0.72) 360px) !important;
      }
      html[data-ytr-bg] #guide-content.ytmusic-app { background: rgba(18, 18, 18, 0.78) !important; }
      html[data-ytr-bg] ytmusic-player-page { background: rgba(14, 14, 16, 0.72) !important; }
      html[data-ytr-bg] #masthead #background.ytd-masthead, html[data-ytr-bg] #frosted-glass.ytd-app {
        background: rgba(15, 15, 15, 0.78) !important;
      }
      html[data-ytr-bg][light] #masthead #background.ytd-masthead, html[data-ytr-bg][light] #frosted-glass.ytd-app {
        background: rgba(255, 255, 255, 0.84) !important;
      }
    `);
  };
  const encodeBgFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1920 / img.width, 1080 / img.height);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let dataUrl = c.toDataURL('image/webp', 0.82);
      if (!dataUrl.startsWith('data:image/webp')) dataUrl = c.toDataURL('image/jpeg', 0.84);
      if (dataUrl.length > 1900000) dataUrl = c.toDataURL('image/jpeg', 0.65);
      customBgData = dataUrl;
      renderCustomBg();
      send({ customBg: dataUrl });
      note.textContent = 'Custom background updated.';
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      note.textContent = 'Could not read that image file.';
    };
    img.src = url;
  };

  const build = () => {
    host = el('ytr-controls');
    const root = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
    const page = new CSSStyleSheet();
    page.replaceSync(`
      /* Descriptions carry their colours inline, from the theme the page was loaded with. */
      html[light] .ytAttributedStringLinkInheritColor[style*="rgb(255, 255, 255)"] { color: rgb(19, 19, 19) !important; }
      html[light] .ytAttributedStringLinkInheritColor[style*="rgb(62, 166, 255)"] { color: rgb(6, 95, 212) !important; }
      html[dark] .ytAttributedStringLinkInheritColor[style*="rgb(19, 19, 19)"] { color: #fff !important; }
      html[dark] .ytAttributedStringLinkInheritColor[style*="rgb(6, 95, 212)"] { color: rgb(62, 166, 255) !important; }
      /* So does the like animation: shape first, then the details some videos draw on it. */
      html[light] like-button-view-model path[fill="rgb(255,255,255)"] { fill: #000; }
      html[light] like-button-view-model path[fill="rgb(26,26,26)"] { fill: #f2f2f2; }
      html[light] like-button-view-model path[stroke="rgb(26,26,26)"] { stroke: #f2f2f2; }
      html[dark] like-button-view-model path[fill="rgb(0,0,0)"] { fill: #fff; }
      html[dark] like-button-view-model path[fill="rgb(242,242,242)"] { fill: #1a1a1a; }
      html[dark] like-button-view-model path[stroke="rgb(242,242,242)"] { stroke: #1a1a1a; }
      /* On its search page YouTube Music centres the search box in the window, which puts it over the switch. */
      @media (min-width: 936px) and (max-width: 1577px) { ytmusic-nav-bar[is-search-page] .center-content.ytmusic-nav-bar {
      position: relative; left: 0; width: 100%; margin-left: 0; padding-left: 100px; transform: none; }
      ytmusic-nav-bar[is-search-page] .right-content.ytmusic-nav-bar { position: static; margin-right: 16px; } }`);
    document.adoptedStyleSheets.push(page);

    const service = (name, text, d, current) =>
      el('button', { type: 'button', title: text, 'aria-label': text, 'aria-current': String(current), onclick: () => current || send({ open: name }) },
        icon(d), el('span', {}, name === 'music' ? 'Music' : 'YouTube'));
    theme = el('select', { className: 'box', id: 'theme', onchange: () => {
      send({ set: { theme: theme.value } });
      note.textContent = music && theme.value === 'light' ? 'YouTube Music only has a dark theme. Light applies to YouTube.' : '';
    } },
      ...['System', 'Dark', 'Light'].map((t) => el('option', { value: t.toLowerCase() }, t)));
    discord = el('input', { type: 'checkbox', id: 'discord', onchange: () => send({ set: { discord: discord.checked } }) });
    closeToTray = el('input', { type: 'checkbox', id: 'close-to-tray', onchange: () => send({ set: { closeToTray: closeToTray.checked } }) });
    freshAutoplay = el('input', { type: 'checkbox', id: 'fresh-autoplay', onchange: () => send({ set: { freshAutoplay: freshAutoplay.checked } }) });
    timedComments = el('input', { type: 'checkbox', id: 'timed-comments', onchange: () => send({ set: { timedComments: timedComments.checked } }) });
    syncedLyrics = el('input', { type: 'checkbox', id: 'synced-lyrics', onchange: () => send({ set: { syncedLyrics: syncedLyrics.checked } }) });
    sponsorBlock = el('input', { type: 'checkbox', id: 'sponsor-block', onchange: () => send({ set: { sponsorBlock: sponsorBlock.checked } }) });
    smoothFade = el('input', { type: 'checkbox', id: 'smooth-fade', onchange: () => send({ set: { smoothFade: smoothFade.checked } }) });
    highOpt = el('option', { value: 'high' }, 'High (256 kbps)');
    audioQuality = el('select', { className: 'box', id: 'audio-quality', onchange: () => {
      send({ set: { audioQuality: audioQuality.value } });
      note.textContent = 'Audio quality applies from the next track.';
    } },
      el('option', { value: 'low' }, 'Low (~50 kbps)'),
      el('option', { value: 'medium' }, 'Medium (~130 kbps)'),
      highOpt);
    dynamicColor = el('input', { type: 'checkbox', id: 'dynamic-color', onchange: () => send({ set: { dynamicColor: dynamicColor.checked } }) });
    season = el('select', { className: 'box', id: 'season', onchange: () => {
      send({ set: { season: season.value } });
      note.textContent = music && season.value !== 'off' ? 'Seasonal themes decorate YouTube.' : '';
    } },
      ...[['auto', 'Auto'], ['christmas', 'Christmas'], ['newyear', 'New Year'], ['winter', 'Winter'],
        ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['halloween', 'Halloween'], ['off', 'Off']]
        .map(([val, text]) => el('option', { value: val }, text)));
    const bgFile = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: () => {
      if (bgFile.files?.[0]) encodeBgFile(bgFile.files[0]);
      bgFile.value = '';
    } });
    bgClear = el('button', { type: 'button', className: 'btn-secondary', hidden: true, onclick: () => {
      customBgData = null;
      renderCustomBg();
      send({ customBg: null });
      note.textContent = 'Custom background removed.';
    } }, 'Clear');
    const bgControls = el('div', { className: 'inline' },
      el('button', { type: 'button', className: 'btn-secondary', onclick: () => bgFile.click() }, 'Choose image'),
      bgClear, bgFile);
    bgDim = el('input', { type: 'range', id: 'bg-dim', min: '40', max: '90', step: '2', value: '72', oninput: () => {
      if (settings) settings.bgDim = Number(bgDim.value);
      renderCustomBg();
    }, onchange: () => send({ set: { bgDim: Number(bgDim.value) } }) });
    statsEnabled = el('input', { type: 'checkbox', id: 'stats-enabled', onchange: () => send({ set: { statsEnabled: statsEnabled.checked } }) });
    genres = el('input', { type: 'checkbox', id: 'genres', onchange: () => send({ set: { genres: genres.checked } }) });
    const lookBox = el('select', { className: 'box', id: 'look', onchange: () => {
      localStorage.setItem('ytr-look', lookBox.value);
      useLook(lookBox.value);
      fillFonts();
      if (settings) receive(settings);
      note.textContent = looks[look]?.dark && settings?.theme === 'light' ? 'This look is always dark.' : '';
    } }, ...Object.entries(looks).map(([id, l]) => el('option', { value: id }, l.name)), el('option', { value: 'original' }, 'Original'));
    lookBox.value = look;
    const fontBox = el('select', { className: 'box', id: 'look-font', onchange: () => window.__ytrFonts.choose(look, fontBox.value) });
    const fontRow = el('div', { className: 'row' }, el('label', { htmlFor: 'look-font' }, 'Font'), fontBox);
    const fillFonts = () => {
      const fonts = window.__ytrFonts.list(look);
      fontRow.hidden = !fonts.length;
      fontBox.replaceChildren(...fonts.map(([id, name]) => el('option', { value: id }, name)));
      fontBox.value = window.__ytrFonts.current(look);
    };
    fillFonts();
    note = el('p', { role: 'status' });
    const shortcuts = Object.entries(ACTIONS).map(([name, text]) => {
      boxes[name] = el('button', { type: 'button', className: 'box', onclick: () => record(name) });
      return el('div', { className: 'row' }, el('span', {}, text), boxes[name]);
    });
    updateText = el('span', {});
    updateBanner = el('div', { className: 'update', hidden: true, role: 'region', 'aria-label': 'Update available' },
      updateText,
      el('div', { className: 'update-actions' },
        el('button', { type: 'button', className: 'btn-primary', onclick: () => updateInfo && send({ openUpdate: updateInfo.url }) }, 'Download'),
        el('button', { type: 'button', className: 'btn-secondary', onclick: () => {
          if (updateInfo) localStorage.setItem('ytr-dismissed-update', updateInfo.version);
          renderUpdate();
        } }, 'Later')));
    dialog = el('dialog', { 'aria-label': 'Settings', onclose: () => record(null) },
      el('header', {}, el('h2', {}, 'Settings'), el('button', { type: 'button', className: 'box', onclick: () => dialog.close() }, 'Close')),
      updateBanner,
      el('div', { className: 'row' }, el('label', { htmlFor: 'theme' }, 'Theme'), theme),
      el('div', { className: 'row' }, el('label', { htmlFor: 'look' }, music ? 'YouTube Music look' : 'YouTube look'), lookBox),
      fontRow,
      el('div', { className: 'row' }, el('label', { htmlFor: 'discord' }, 'Show what I play on Discord'), discord),
      el('div', { className: 'row' }, el('label', { htmlFor: 'close-to-tray' }, 'Hide to tray on close'), closeToTray),
      el('div', { className: 'row' }, el('label', { htmlFor: 'sponsor-block' }, 'Skip sponsors (SponsorBlock)'), sponsorBlock),
      el('div', { className: 'row' }, el('label', { htmlFor: 'synced-lyrics' }, 'Lyrics that follow the song (LRCLIB)'), syncedLyrics),
      el('div', { className: 'row' }, el('label', { htmlFor: 'fresh-autoplay' }, 'Music autoplay that learns my taste'), freshAutoplay),
      el('div', { className: 'row' }, el('label', { htmlFor: 'timed-comments' }, 'Comments at their moment in the song'), timedComments),
      el('div', { className: 'row' }, el('label', { htmlFor: 'smooth-fade' }, 'Smooth fade on play and pause'), smoothFade),
      el('div', { className: 'row' }, el('label', { htmlFor: 'audio-quality' }, 'Audio quality'), audioQuality),
      el('div', { className: 'row' }, el('label', { htmlFor: 'dynamic-color' }, 'Match colors to cover art'), dynamicColor),
      el('div', { className: 'row' }, el('label', { htmlFor: 'season' }, 'Seasonal theme'), season),
      el('div', { className: 'row' }, el('span', {}, 'Custom background'), bgControls),
      el('div', { className: 'row' }, el('label', { htmlFor: 'bg-dim' }, 'Background overlay'), bgDim),
      el('div', { className: 'row' }, el('label', { htmlFor: 'stats-enabled' }, 'Track listening stats'), statsEnabled),
      el('div', { className: 'row' }, el('label', { htmlFor: 'genres' }, 'Find music genres (iTunes)'), genres),
      ...shortcuts, note);
    dialog.addEventListener('keydown', capture);

    statsBody = el('div', {});
    statsClearBtn = el('button', { type: 'button', className: 'btn-danger', onclick: () => {
      if (!clearArmed) {
        clearArmed = true;
        statsClearBtn.textContent = 'Confirm clear';
        return;
      }
      clearArmed = false;
      statsClearBtn.textContent = 'Clear data';
      send({ clearStats: true });
    } }, 'Clear data');
    statsDialog = el('dialog', { className: 'stats-dialog', 'aria-label': 'Your Stats', onclose: () => {
      clearArmed = false;
      statsClearBtn.textContent = 'Clear data';
    } },
      el('header', {}, el('h2', {}, 'Your Stats'), el('button', { type: 'button', className: 'box', onclick: () => statsDialog.close() }, 'Close')),
      statsBody,
      el('div', { className: 'stats-foot' },
        el('span', {}, 'Stored locally on this PC'),
        statsClearBtn));
    // YouTube's own keys, such as K for pause, must not react to typing in the panel.
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

    gear = el('button', { type: 'button', className: 'gear', title: 'Player settings', 'aria-label': 'Player settings', onclick: () => { send({ settings: true }); note.textContent = ''; dialog.showModal(); } }, icon(GEAR));
    const statsBtn = el('button', { type: 'button', className: 'gear', title: 'Your Stats', 'aria-label': 'Your Stats', onclick: () => {
      send({ getStats: true });
      renderStats();
      statsDialog.showModal();
    } }, icon(CHART));
    root.append(
      el('div', { className: 'switch', role: 'group', 'aria-label': 'Service' },
        service('youtube', 'Open YouTube', PLAY, !music), service('music', 'Open YouTube Music', NOTE, music)),
      statsBtn,
      gear,
      dialog,
      statsDialog);
    renderUpdate();
    const shade = () => host.toggleAttribute('dark', music || document.documentElement.hasAttribute('dark'));
    new MutationObserver(shade).observe(document.documentElement, { attributeFilter: ['dark'] });
    shade();
  };

  const show = () => {
    for (const [name, box] of Object.entries(boxes)) {
      box.textContent = recording === name ? 'Press keys' : label(settings.keys[name]);
      box.setAttribute('aria-pressed', String(recording === name));
      box.setAttribute('aria-label', `${ACTIONS[name]}: ${box.textContent}`);
    }
    theme.value = settings.theme;
    discord.checked = settings.discord;
    closeToTray.checked = settings.closeToTray !== false;
    freshAutoplay.checked = !!settings.freshAutoplay;
    timedComments.checked = !!settings.timedComments;
    syncedLyrics.checked = !!settings.syncedLyrics;
    sponsorBlock.checked = !!settings.sponsorBlock;
    smoothFade.checked = settings.smoothFade !== false;
    const acct = window.__ytrAccount?.();
    const isPremium = acct === 'Premium';
    highOpt.disabled = !isPremium;
    highOpt.textContent = isPremium ? 'High (256 kbps)' : 'High (Requires Premium)';
    const savedQ = settings.audioQuality || 'medium';
    audioQuality.value = !isPremium && savedQ === 'high' ? 'medium' : savedQ;
    dynamicColor.checked = settings.dynamicColor !== false;
    season.value = settings.season || 'auto';
    bgDim.value = String(settings.bgDim ?? 72);
    statsEnabled.checked = settings.statsEnabled !== false;
    genres.checked = !!settings.genres;
    renderCustomBg();
  };
  // Shortcuts are paused while a new one is recorded, or pressing the old one would run it.
  const record = (name) => {
    if (!settings || (!name && !recording)) return;
    recording = name;
    send({ recording: !!name });
    note.textContent = name ? 'Press the new shortcut, or Esc to cancel.' : '';
    show();
  };
  const capture = (e) => {
    if (!recording || [16, 17, 18, 91].includes(e.keyCode)) return;
    e.preventDefault();
    const name = recording;
    record(null);
    if (e.key === 'Escape') return;
    const key = { mods: (e.ctrlKey && 1) | (e.altKey && 2) | (e.shiftKey && 4), vk: e.keyCode };
    const before = JSON.stringify(settings.keys[name]);
    if (JSON.stringify(key) === before) return;
    window.__ytrSettings = (s) => {
      window.__ytrSettings = receive;
      receive(s);
      note.textContent = JSON.stringify(s.keys[name]) === JSON.stringify(key) || label(s.keys[name]) === label(key)
        ? `Saved: ${label(key)}` : 'That shortcut cannot be used. Try Ctrl or Alt with a letter or number, or a function key.';
    };
    send({ set: { keys: { [name]: key } } });
  };
  // YouTube reads the colour scheme only while loading, but its stylesheet holds both sets of colours.
  // Switching them here keeps the video playing and this panel open. YouTube Music is always dark.
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  let loadedDark, fixed;
  const paint = (dark) => {
    const html = document.documentElement;
    // A few colours are pinned to the theme the page was loaded with, so that rule is switched off for the other one.
    fixed ??= [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((x) => x.selectorText === ':root:root');
    for (const rule of fixed) rule.selectorText = dark === loadedDark ? ':root:root' : ':root:root:not(*)';
    // Parts of the page carry their own copy of the theme.
    const parts = document.querySelectorAll(dark ? 'ytd-masthead, ytd-comment-view-model, ytd-watch-flexy' : 'ytd-app [dark], [is-dark-theme]');
    html.toggleAttribute('dark', dark);
    html.toggleAttribute('light', !dark);
    for (const e of parts) e.toggleAttribute(e.localName === 'ytd-watch-flexy' ? 'is-dark-theme' : 'dark', dark);
    for (const e of document.querySelectorAll('yt-searchbox, yt-searchbox [class*="ytSearchboxComponent"]')) {
      for (const c of [...e.classList]) {
        const base = /^(ytSearchboxComponent(?:Host|InputBox|SearchButton|SuggestionsContainer))(Dark)?$/.exec(c)?.[1];
        if (base) e.classList.toggle(`${base}Dark`, dark);
      }
    }
  };
  scheme.addEventListener('change', () => {
    if (!music && !looks[look]?.dark) document.startViewTransition(() => paint(scheme.matches));
  });
  const receive = (s) => {
    settings = s;
    // An appearance chosen in YouTube's own menu would win over this setting.
    const dark = document.documentElement.hasAttribute('dark');
    loadedDark ??= dark;
    const wanted = looks[look]?.dark || (s.theme === 'system' ? null : s.theme === 'dark');
    if (!music && wanted !== null && dark !== wanted) paint(!dark);
    if (dialog) show();
  };
  const renderUpdate = () => {
    if (!gear || !updateBanner) return;
    const active = updateInfo && localStorage.getItem('ytr-dismissed-update') !== updateInfo.version;
    gear.toggleAttribute('data-update', !!active);
    const labelText = active ? `Player settings (version ${updateInfo.version} available)` : 'Player settings';
    gear.title = labelText;
    gear.setAttribute('aria-label', labelText);
    updateBanner.hidden = !active;
    if (active) updateText.textContent = `Version ${updateInfo.version} is available`;
  };
  window.__ytrUpdate = (info) => {
    updateInfo = info;
    renderUpdate();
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
    const img = el('img', { className: 'cover', alt: '', decoding: 'async', src: src.replace(/=w\d+-h\d+/, `=w${size}-h${size}`).replace(/\/(?:hq|sd|maxres)default\.jpg.*$/, '/mqdefault.jpg') });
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
  const renderStats = () => {
    if (!statsBody) return;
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
      const pic = picture(a.art, 240);
      pic.style.setProperty('--size', `${116 - i * 14}px`);
      return el('div', { className: 'face' }, pic, el('div', { className: 'rank-name' }, a.name), el('div', { className: 'rank-sub' }, times(a)));
    }));
    const genreBox = () => {
      if (b.genres.length) return mosaic(b.genres);
      if (!isMusic) return null;
      if (settings?.genres) return el('p', {}, 'Genres appear here as soon as they are found.');
      return el('div', { className: 'ask' }, el('span', {}, 'Finding genres sends artist names to the iTunes catalog.'),
        el('button', { type: 'button', className: 'btn-primary', onclick: () => {
          if (settings) settings.genres = true;
          send({ set: { genres: true } });
          send({ getStats: true });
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
  window.__ytrStats = (data) => {
    statsData = data;
    renderStats();
  };
  window.__ytrCustomBg = (dataUrl) => {
    customBgData = dataUrl || null;
    renderCustomBg();
  };
  window.__ytrSettings = receive;

  // The top bar is rendered after the page loads, so wait for it once.
  const place = () => {
    const bar = document.querySelector(music ? 'ytmusic-nav-bar .right-content' : 'ytd-masthead #end');
    if (!bar) return false;
    if (!host) {
      build();
      send({ settings: true });
    }
    bar.prepend(host);
    return true;
  };
  const wait = () => {
    if (place()) return;
    const o = new MutationObserver(() => place() && o.disconnect());
    o.observe(document.documentElement, { childList: true, subtree: true });
  };
  addEventListener('DOMContentLoaded', wait);
  addEventListener('yt-navigate-finish', () => host?.isConnected || wait());
})();
