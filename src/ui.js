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

  const { el, icon, NOTE } = window.__ytrStatsPanel;
  const CSS = window.__ytrStatsPanel.CSS + `
    .switch { display: inline-flex; padding: 3px; border-radius: var(--round, 20px); background: var(--soft); }
    .switch button { height: 30px; padding: 0 12px; border-radius: var(--round, 15px); display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
    .switch button:hover, .gear:hover { background: var(--soft); }
    .switch [aria-current=true] { background: var(--on); color: var(--onfg); }
    .gear { position: relative; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; }
    .gear[data-update]::after { content: ""; position: absolute; top: 6px; right: 6px; width: 9px; height: 9px; border-radius: 50%;
      background: var(--accent, #d92b3a); box-shadow: 0 0 0 2px var(--bg); }
    .update { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; margin-bottom: 12px;
      border-radius: 12px; background: var(--soft); border: 1px solid var(--accent, #d92b3a); }
    .update[hidden] { display: none; }
    .update-actions { display: flex; gap: 8px; flex: none; }
    .btn-primary[hidden] { display: none; } .btn-primary:disabled { opacity: .7; cursor: default; }
    .btn-secondary { height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--line); }
    .btn-secondary:hover { background: var(--soft); }
    .inline { display: inline-flex; align-items: center; gap: 8px; }
    input[type=range] { width: 120px; height: auto; }
    @media (max-width: 1000px) { .switch span { display: none; } .switch button { padding: 0 9px; } }
    @media (max-width: 700px) { :host { position: fixed; right: 16px; top: calc(100vh - 136px); z-index: 3000; margin: 0; padding: 4px; border-radius: 24px; background: var(--bg); box-shadow: 0 0 0 1px var(--line); } }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 52px; border-top: 1px solid var(--line); }
    .row[hidden] { display: none; }
    .box[aria-pressed=true] { border-color: #3ea6ff; }
    input { width: 20px; height: 20px; accent-color: var(--accent, #d92b3a); cursor: pointer; }
    [role=status] { min-height: 20px; margin: 12px 0 0; }`;
  const PLAY = 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm6 3.5v7l6-3.5z';
  const GEAR = 'M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.2h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z';
  const CHART = 'M4 19h16v2H4zm2-7h3v6H6zm5-5h3v11h-3zm5-4h3v15h-3z';
  const ACTIONS = { youtube: 'Open YouTube', music: 'Open YouTube Music', discord: 'Discord status on or off' };

  const NAMES = { 33: 'Page Up', 34: 'Page Down', 35: 'End', 36: 'Home', 37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down',
    186: ';', 187: '=', 188: ',', 189: '-', 190: '.', 191: '/', 192: '`', 219: '[', 220: '\\', 221: ']', 222: "'" };
  const label = ({ mods, vk }) => [mods & 1 && 'Ctrl', mods & 2 && 'Alt', mods & 4 && 'Shift',
    vk >= 112 && vk <= 135 ? 'F' + (vk - 111) : NAMES[vk] ?? String.fromCharCode(vk)].filter(Boolean).join(' + ');

  let host, dialog;
  let genres, theme, discord, closeToTray, sponsorBlock, syncedLyrics, freshAutoplay, timedComments, smoothFade, audioQuality, highOpt, dynamicColor, season, bgDim, bgClear, statsEnabled, note, settings, recording, gear, updateBanner, updateText, update, customBgData, shownBg = '';
  const boxes = {}, updateButtons = [];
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
    const updateButton = () => {
      const b = el('button', { type: 'button', className: 'btn-primary', onclick: () => {
        send({ installUpdate: true });
        for (const other of updateButtons) other.disabled = true;
        for (const other of updateButtons) other.textContent = 'Updating';
      } }, 'Update');
      updateButtons.push(b);
      return b;
    };
    const barUpdate = updateButton();
    updateBanner = el('div', { className: 'update', hidden: true, role: 'region', 'aria-label': 'Update available' },
      updateText,
      el('div', { className: 'update-actions' },
        updateButton(),
        el('button', { type: 'button', className: 'btn-secondary', onclick: () => {
          if (update) localStorage.setItem('ytr-dismissed-update', update);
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

    // YouTube's own keys, such as K for pause, must not react to typing in the panel.
    for (const type of ['keydown', 'keyup', 'keypress']) host.addEventListener(type, (e) => e.stopPropagation());

    gear = el('button', { type: 'button', className: 'gear', title: 'Player settings', 'aria-label': 'Player settings', onclick: () => { send({ settings: true }); note.textContent = ''; dialog.showModal(); } }, icon(GEAR));
    const stats = window.__ytrStatsPanel.build({ music, clear: () => send({ clearStats: true }), genresOn: () => settings?.genres,
      showGenres: () => {
        if (settings) settings.genres = true;
        send({ set: { genres: true } });
        send({ getStats: true });
      } });
    // Songs from version 0.5.0 were recorded without a cover. The search runs without the account, so it stays out of the user's history.
    const all = (o, key) => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => (k === key ? [v] : all(v, key))) : []);
    const plain = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const text = (t) => t?.runs?.map((r) => r.text).join('') || '';
    const findCover = async (isMusic, { title, artist }) => {
      const client = isMusic ? { clientName: 'WEB_REMIX', clientVersion: '1.20260101.01.00', hl: 'en' } : { clientName: 'WEB', clientVersion: '2.20260101.00.00', hl: 'en' };
      const answer = await fetch('/youtubei/v1/search?prettyPrint=false', {
        method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' },
        // Only songs, or only videos.
        body: JSON.stringify({ context: { client }, query: `${title} ${artist}`, params: isMusic ? 'EgWKAQIIAWoKEAkQBRAKEAMQBA==' : 'EgIQAQ==' }),
      });
      const found = await answer.json();
      const same = (t, a) => plain(t) === plain(title) && plain(a) === plain(artist);
      if (!isMusic) {
        const v = all(found, 'videoRenderer').find((x) => same(text(x.title), text(x.ownerText)));
        return v && `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
      }
      const column = (x, i) => text(x.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer.text);
      const song = all(found, 'musicResponsiveListItemRenderer').find((x) => same(column(x, 0), column(x, 1).split(' • ')[0]));
      return song?.thumbnail?.musicThumbnailRenderer?.thumbnail.thumbnails.at(-1).url;
    };
    const searched = new Set(), showStats = window.__ytrStats;
    window.__ytrStats = async (data) => {
      showStats(data);
      const missing = ['music', 'video'].flatMap((kind) => data[kind].coverless.map((t) => ({ ...t, music: kind === 'music' })))
        .filter((t) => !searched.has(JSON.stringify(t)));
      for (const t of missing) searched.add(JSON.stringify(t));
      const covers = await Promise.all(missing.map(async (t) => ({ ...t, art: await findCover(t.music, t).catch(() => null) })));
      if (covers.some((c) => c.art)) send({ covers });
    };
    const statsBtn = el('button', { type: 'button', className: 'gear', title: 'Your Stats', 'aria-label': 'Your Stats', onclick: () => {
      send({ getStats: true });
      stats.open();
    } }, icon(CHART));
    root.append(
      el('div', { className: 'switch', role: 'group', 'aria-label': 'Service' },
        service('youtube', 'Open YouTube', PLAY, !music), service('music', 'Open YouTube Music', NOTE, music)),
      barUpdate,
      statsBtn,
      gear,
      dialog,
      stats.dialog);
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
    const active = update && localStorage.getItem('ytr-dismissed-update') !== update;
    gear.toggleAttribute('data-update', !!active);
    const labelText = active ? `Player settings (version ${update} available)` : 'Player settings';
    gear.title = labelText;
    gear.setAttribute('aria-label', labelText);
    updateBanner.hidden = updateButtons[0].hidden = !active;
    updateButtons[0].title = `Version ${update} is available. The app restarts by itself.`;
    updateText.textContent = `Version ${update} is available`;
  };
  window.__ytrUpdate = (version) => {
    update = version;
    for (const b of updateButtons) {
      b.disabled = false;
      b.textContent = 'Update';
    }
    renderUpdate();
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
