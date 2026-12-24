// Layout shared by the looks for YouTube Music, and the Spotify look for both services.
// Colours and layout only: no page element is moved or replaced. Fonts come from Google Fonts, as YouTube's own do.
(() => {
  const music = location.hostname === 'music.youtube.com';
  if (!music && location.hostname !== 'www.youtube.com') return;

  const face = (family, weight, file, ext, more = '') => [[ext, 'U+0100-02BA, U+1E00-1E9F, U+1EF2-1EFF'], [file, 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02DC, U+2000-206F, U+20AC, U+2122']]
    .filter(([f]) => f).map(([f, range]) => `@font-face { font-family: "${family}"; font-weight: ${weight}; ${more} font-display: swap; src: url(https://fonts.gstatic.com/s/${f}.woff2) format("woff2"); unicode-range: ${range}; }`).join('');
  // Every text on the page, icons excepted. YouTube sets its font on many elements separately.
  const textFont = (font) => `
    html, body, ytd-app, ytmusic-app, yt-formatted-string, yt-attributed-string, input, button, tp-yt-paper-tab, tp-yt-paper-item, ytr-controls,
    #movie_player .ytp-time-display, #video-title, #content-text, span[class^="ytAttributedString"], [class*="ytSpecButtonShape"], [class*="ytChipShape"],
    [class*="ytLockupMetadata"], [class*="ytContentMetadata"], ytd-app span, ytd-app a, ytd-app h1, ytd-app h2, ytd-app h3, ytmusic-app :is(span, div, a, iron-label), ytd-app tp-yt-paper-button { font-family: ${font} !important; }`;

  const MUSIC = `
    html { --ytr-gap: 8px; scrollbar-color: #ffffff4d transparent; }
    #guide-wrapper.ytmusic-app { background: var(--ytr-frame) !important; }
    #nav-bar-background.ytmusic-app-layout, #mini-guide-background.ytmusic-app-layout { opacity: 1 !important; background: var(--ytr-frame) !important; border: 0 !important; }
    #nav-bar-divider.ytmusic-app-layout { display: none; }
    ytmusic-guide-entry-renderer tp-yt-paper-item { border-radius: 6px !important; }
    ytmusic-guide-entry-renderer[active] tp-yt-paper-item { background: var(--ytr-soft) !important; }
    ytmusic-guide-entry-renderer[active] .guide-icon { color: var(--ytr-acc) !important; --yt-icon-color: var(--ytr-acc); }
    ytmusic-search-box #input-box, ytmusic-search-box .search-box { border-radius: 24px !important; background: var(--ytr-field) !important; border-color: transparent !important; }
    ytmusic-search-box:not([opened]) .search-box:hover { background: var(--ytr-soft) !important; }
    ytmusic-search-box:focus-within .search-box { border-color: #fff !important; }
    ytmusic-chip-cloud-chip-renderer a, ytmusic-chip-cloud-chip-renderer .ytmusic-chip-cloud-chip-renderer { border-radius: 999px !important; }

    ytmusic-two-row-item-renderer:hover .image-wrapper img { transform: scale(1.03); }
    ytmusic-play-button-renderer { --ytmusic-play-button-icon-color: var(--ytr-accfg); }
    ytmusic-item-thumbnail-overlay-renderer ytmusic-play-button-renderer { background: var(--ytr-acc) !important; border-radius: 50%; }
    ytmusic-play-button-renderer .icon { color: var(--ytr-accfg) !important; transform: scale(.7); }

    .scroller { scrollbar-width: thin; scrollbar-color: #ffffff4d transparent; }
    /* Carousels have arrow buttons. The chips have none, so their bar shows while pointed at. */
    #items.ytmusic-carousel { scrollbar-width: none; }
    #chips.ytmusic-chip-cloud-renderer:not(:hover) { scrollbar-color: transparent transparent; }
    ytmusic-player-queue-item[selected] .song-title { color: var(--ytr-acc) !important; }
    ytmusic-player-queue-item { border-radius: 4px; --ytmusic-divider: transparent; }

    .repeat.ytmusic-player-bar, .shuffle.ytmusic-player-bar { position: relative; }
    ytmusic-player-bar:not([repeat-mode="NONE"], [repeat-mode="DISABLED"]) .repeat.ytmusic-player-bar,
    ytmusic-player-bar[shuffle-on] .shuffle.ytmusic-player-bar { color: var(--ytr-acc) !important; }
    ytmusic-player-bar:not([repeat-mode="NONE"], [repeat-mode="DISABLED"]) .repeat.ytmusic-player-bar::after,
    ytmusic-player-bar[shuffle-on] .shuffle.ytmusic-player-bar::after {
      content: ""; position: absolute; left: calc(50% - 2px); bottom: 1px; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
    #progress-bar.ytmusic-player-bar { --paper-slider-active-color: #fff; --paper-progress-active-color: #fff; }
    ytmusic-player-bar #progress-bar.ytmusic-player-bar:hover, #progress-bar.ytmusic-player-bar[focused] { --paper-slider-active-color: var(--ytr-acc); --paper-progress-active-color: var(--ytr-acc); }
    ytmusic-player-bar:hover #progress-bar.ytmusic-player-bar, ytmusic-player-bar #progress-bar.ytmusic-player-bar[focused] { --paper-slider-knob-color: #fff; --paper-slider-knob-start-color: #fff; --paper-slider-knob-start-border-color: #fff; }

    @media (min-width: 936px) {
      /* Cover and title left, buttons above the progress bar in the middle, the rest right. */
      ytmusic-player-bar:not([player-fullscreened]) { --side: 30%; grid-template-columns: var(--side) minmax(0, 1fr) var(--side); grid-template-areas: "middle start end"; }
      ytmusic-player-bar:not([player-fullscreened]) .left-controls.ytmusic-player-bar { position: relative; justify-content: center; align-items: flex-start; padding-top: 6px; }
      ytmusic-player-bar:not([player-fullscreened]) .left-controls yt-icon-button.ytmusic-player-bar { margin: 0 8px; }
      ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar {
        width: 36px; height: 36px; border-radius: 50%; background: #fff !important; color: #000 !important; --yt-icon-button-icon-width: 26px; --yt-icon-button-icon-height: 26px; }
      ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar:hover { background: var(--ytr-acc) !important; color: var(--ytr-accfg) !important; }
      ytmusic-player-bar:not([player-fullscreened]) .time-info.ytmusic-player-bar { position: absolute; left: 0; bottom: 6px; margin: 0; width: 88px; text-align: right; font-variant-numeric: tabular-nums; }
      ytmusic-player-bar:not([player-fullscreened]) .middle-controls.ytmusic-player-bar { justify-content: flex-start; padding-left: 16px; }
      ytmusic-player-bar:not([player-fullscreened]) .image.ytmusic-player-bar { border-radius: 4px; }
      ytmusic-player-bar:not([player-fullscreened]) .content-info-wrapper.ytmusic-player-bar { margin-left: 12px; }
      ytmusic-player-bar:not([player-fullscreened]) .menu.ytmusic-player-bar { margin: 0; }
      ytmusic-player-bar:not([player-fullscreened]) #progress-bar.ytmusic-player-bar { top: 58px; left: calc(var(--side) + 84px) !important; width: calc(100% - 2 * var(--side) - 100px); }
      ytmusic-player-bar:not([player-fullscreened]) #progress-bar.ytmusic-player-bar #progressContainer { border-radius: 2px; overflow: hidden; }
      ytmusic-player-bar:not([player-fullscreened]) #progress-bar.ytmusic-player-bar { --paper-slider-height: 4px; }
      ytmusic-player-bar:not([player-fullscreened]) #hover-time-info.ytmusic-player-bar { top: 50px; z-index: 1; pointer-events: none; }
      ytmusic-player-bar:not([player-fullscreened]):has(#progress-bar:active) #hover-time-info.ytmusic-player-bar { display: none !important; }
    }
    @media (prefers-reduced-motion: no-preference) {
      ytmusic-two-row-item-renderer .image-wrapper img { transition: transform .2s; }
      ytmusic-player-bar .play-pause-button.ytmusic-player-bar { transition: background-color .15s, transform .1s; }
      ytmusic-player-bar .play-pause-button.ytmusic-player-bar:active { transform: scale(.94); }
    }
    /* Shortcuts: the short lists of songs become tiles. */
    ytmusic-carousel ytmusic-responsive-list-item-renderer { border-radius: var(--ytr-r); background: var(--ytr-tile); }
    ytmusic-carousel ytmusic-responsive-list-item-renderer:hover { background: var(--ytr-soft); }

    /* Playlist covers in the side bar, see home.js. */
    ytmusic-guide-entry-renderer[ytr-cover] tp-yt-paper-item { padding-left: 64px !important; }
    ytmusic-guide-entry-renderer[ytr-cover] tp-yt-paper-item::before { content: ""; position: absolute; left: 8px; top: 4px; width: 40px; height: 40px; border-radius: var(--ytr-r); background: var(--ytr-cover) center / cover; }
    ytmusic-guide-entry-renderer[ytr-cover] .guide-icon { display: none; }

    /* The banner on the home page, see home.js. */
    .ytr-hero { position: relative; overflow-x: clip; isolation: isolate; box-sizing: border-box; min-height: 330px; padding: 96px 56px 28px; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; gap: 6px; color: #fff; }
    .ytr-hero h2 { margin: 0; max-width: 12em; text-wrap: balance; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .ytr-hero p { margin: 0 0 14px; max-width: 60ch; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ytr-hero button { cursor: pointer; border: 0; min-height: 46px; padding: 0 26px; font-size: 16px; font-weight: 700; background: var(--ytr-acc); color: var(--ytr-accfg); border-radius: var(--ytr-btn); }
    .ytr-hero button:hover { filter: brightness(1.12); }
    .ytr-hero :focus-visible, .ytr-now :focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
    .ytr-hero-text { display: contents; }
    .ytr-shelf, .ytr-meter, .ytr-deck, .ytr-poster { display: none; }
    .ytr-art { position: absolute; z-index: -1; background: var(--art) center / cover; }

    /* Lyrics are for singing along: large, one thought per line. */
    ytmusic-description-shelf-renderer[is-track-lyrics-page] .description { font-size: clamp(22px, 2.1vw, 32px) !important; line-height: 1.32 !important; font-weight: 700 !important; letter-spacing: -.01em; }
    @media (min-width: 936px) { ytmusic-player-page:not([player-fullscreened]) #side-panel.ytmusic-player-page { width: 42%; max-width: none; margin-left: 40px; } }`;

  const LOOK = `
    ${face('Gabarito', '650 900', 'gabarito/v9/QGYtz_0dZAGKJJ4t3HtoW4U', 'gabarito/v9/QGYtz_0dZAGKJJ4t3HtmW4XUng')}
    ${textFont('Gabarito, "Segoe UI", sans-serif')}
    html { --ytr-acc: var(--ytr-art-accent, #1ed760); --ytr-accfg: var(--ytr-art-fg, #000); --ytr-frame: #000; --ytr-soft: #2a2a2a; --ytr-field: #1f1f1f; --ytr-tile: #ffffff12; --ytr-r: 6px; --ytr-btn: 99px; }
    ytr-controls { --on: var(--ytr-art-accent, #1ed760); --onfg: var(--ytr-art-fg, #000); --bg: #282828; --accent: var(--ytr-art-accent, #1ed760); }

`;

  const LOOK_MUSIC = `
    html {
      --ytmusic-background: #121212; --ytmusic-general-background-a: #121212; --ytmusic-general-background-c: #121212;
      --ytmusic-player-page-background: #121212; --ytmusic-nav-bar: #000; --ytmusic-player-bar-background: #000;
      --ytmusic-guide-divider: transparent; --ytmusic-divider: #ffffff1a;
      --ytmusic-menu-popup-background: #282828; --ytmusic-dialog-background-color: #282828; --ytmusic-search-background: #282828;
      --ytmusic-play-pause-button-background: var(--ytr-acc); --ytmusic-responsive-header-primary-button-background: var(--ytr-acc);
    }
    body { background: #121212 !important; }
    ytmusic-browse-response .background-gradient { background: linear-gradient(var(--ytr-art-tint, #1b5e3b), #121212 360px) !important; }
    ytmusic-player-page { background: radial-gradient(75% 55% at 50% 0%, var(--ytr-art-tint, transparent), transparent 72%), #121212 !important; }
    /* The page itself scrolls, so the rounded panel is a frame drawn over its edges. */
    ytmusic-app-layout:not([player-page-open], [player-fullscreened])::before {
      content: ""; position: fixed; z-index: 2; pointer-events: none; border-radius: 8px; box-shadow: 0 0 0 16px #000;
      top: var(--ytmusic-nav-bar-height); right: var(--ytr-gap); bottom: var(--ytr-gap); left: calc(var(--ytmusic-guide-width) + var(--ytr-gap));
    }
    ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened])::before { bottom: calc(var(--ytmusic-player-bar-height) + var(--ytr-gap)); }
    #guide-content.ytmusic-app { box-sizing: border-box; margin-left: var(--ytr-gap); width: calc(100% - var(--ytr-gap)) !important; background: #121212 !important; border-radius: 8px;
      height: calc(100vh - var(--ytmusic-nav-bar-height) - var(--ytr-gap)) !important; overflow: hidden; }
    ytmusic-app-layout[player-visible] #guide-content.ytmusic-app { height: calc(100vh - var(--ytmusic-nav-bar-height) - var(--ytmusic-player-bar-height) - var(--ytr-gap)) !important; }
    #guide-renderer.ytmusic-app { width: 100% !important; }


    .title.ytmusic-carousel-shelf-basic-header-renderer { font-size: 26px !important; font-weight: 800 !important; letter-spacing: -.015em; }
    .ytr-hero { margin-bottom: 12px; }
    .ytr-hero h2 { font-size: clamp(44px, 6.4vw, 92px); line-height: .98; font-weight: 900; letter-spacing: -.03em; padding-bottom: .1em; }
    .ytr-hero .ytr-art { inset: 0; background-position: 50% 30%; mask: linear-gradient(#000 45%, transparent); }
    .ytr-hero .ytr-art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(80deg, #121212d9, #12121240 55%, transparent); }
    .ytr-hero .ytr-art b, .ytr-hero .ytr-art2 { display: none; }

    /* What is playing, beside the page. */
    .ytr-now { display: none; }
    @media (min-width: 1200px) {
      html:not(.library) ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened]) { --ytr-side: 288px; }
      html:not(.library) ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened])::before { right: calc(var(--ytr-side) + var(--ytr-gap)); }
      html:not(.library) ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened]) > #content { margin-right: var(--ytr-side); }
      html:not(.library) ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened]) > #content > * { --ytmusic-content-width: calc(100vw - var(--ytmusic-guide-width) - var(--ytr-side) - 96px); }
      html:not(.library) ytmusic-app-layout[player-visible]:not([player-page-open], [player-fullscreened]) > .ytr-now { display: flex; }
    }
    .ytr-now { position: fixed; z-index: 3; box-sizing: border-box; width: 280px; right: var(--ytr-gap); top: var(--ytmusic-nav-bar-height); bottom: calc(var(--ytmusic-player-bar-height) + var(--ytr-gap));
      flex-direction: column; gap: 4px; padding: 14px; overflow: hidden auto; scrollbar-width: thin; border-radius: 8px; background: linear-gradient(var(--ytr-art-tint, #1f1f1f), #121212 460px); color: #fff; }
    .ytr-now button { cursor: pointer; border: 0; background: none; color: inherit; padding: 0; text-align: left; }
    .ytr-now .big { flex: none; width: 100%; aspect-ratio: 1; border-radius: 8px; background: var(--ytr-song) center / cover; margin-bottom: 10px; }
    .ytr-now h2 { margin: 0; font-size: 24px; line-height: 1.1; font-weight: 800; letter-spacing: -.015em; }
    .ytr-now p { margin: 0; color: #c4c4c4; font-size: 15px; }
    .ytr-now h3 { margin: 20px 0 4px; font-size: 16px; font-weight: 700; }
    .ytr-now .next { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 0 10px; align-items: center; padding: 6px; margin: 0 -6px; border-radius: 6px; }
    .ytr-now .next:hover { background: #ffffff1a; }
    .ytr-now .next i { grid-row: span 2; width: 44px; height: 44px; border-radius: 4px; background: var(--art) center / cover; }
    .ytr-now .next b, .ytr-now .next small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ytr-now .next b { font-size: 15px; font-weight: 600; } .ytr-now .next small { color: #b3b3b3; font-size: 13px; }

    @media (min-width: 936px) {
      ytmusic-app-layout[player-page-open]:not([player-fullscreened]) > ytmusic-player-page[slot="player-page"] {
        left: calc(var(--ytmusic-guide-width) + var(--ytr-gap)); width: calc(100vw - var(--ytmusic-guide-width) - 2 * var(--ytr-gap));
        height: calc(100vh - var(--ytmusic-nav-bar-height) - var(--ytmusic-player-bar-height) - var(--ytr-gap));
        border-radius: 8px; box-shadow: 0 0 0 16px #000; }

    }`;

  const LOOK_YOUTUBE = `
    html, html[dark] { --yt-spec-base-background: #121212; --yt-spec-raised-background: #1f1f1f; --yt-spec-menu-background: #282828; --yt-spec-general-background-a: #121212; background: #121212 !important; }
    ytd-app { background: radial-gradient(90% 420px at 50% 0, var(--ytr-art-tint, #14452c), transparent) #121212 !important; }
    #masthead #background.ytd-masthead, #frosted-glass.ytd-app { background: #000 !important; backdrop-filter: none !important; }
    #guide[persistent] #guide-content.ytd-app, ytd-mini-guide-renderer, ytd-mini-guide-entry-renderer { background: transparent !important; }
    #cinematics-container, #cinematics-full-bleed-container { display: none !important; }
    ytd-watch-metadata h1 yt-formatted-string { font-size: 26px !important; line-height: 1.15 !important; font-weight: 800 !important; letter-spacing: -.015em; }
    ytd-guide-entry-renderer[active] tp-yt-paper-item { background: #2a2a2a !important; }
    yt-lockup-view-model { border-radius: 10px; } yt-lockup-view-model:hover { background: #ffffff14; box-shadow: 0 0 0 6px #ffffff14; }
    #subscribe-button-shape button, ytd-watch-metadata #subscribe-button button { background: var(--ytr-acc) !important; color: var(--ytr-accfg) !important; }
    .ytp-play-progress, .ytp-swatch-background-color { background: var(--ytr-acc) !important; }`;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync((music ? MUSIC : '') + LOOK + (music ? LOOK_MUSIC : LOOK_YOUTUBE));
  window.__ytrLooks = { spotify: { name: 'Spotify', sheet, dark: true } };
  window.__ytrLookParts = { face, textFont, base: music ? MUSIC : '' };
  if (!music) return;

  // YouTube's hover time assumes that the progress bar starts at the left edge of the window.
  // While the bar is dragged the event stays as it is, because the slider reads it too.
  const hovered = (e) => (document.documentElement.getAttribute('ytr-look') === 'original' || e.buttons ? null : e.target.closest?.('ytmusic-player-bar:not([player-fullscreened]) #progress-bar'));
  addEventListener('mousemove', (e) => {
    const start = hovered(e)?.querySelector('#progressContainer')?.getBoundingClientRect().left;
    if (!(start > 1)) return;
    e.__ytrX = e.clientX;
    Object.defineProperty(e, 'clientX', { value: e.clientX - start });
  }, true);
  addEventListener('mousemove', (e) => {
    if (e.__ytrX) document.querySelector('ytmusic-player-bar #hover-time-info').style.left = `${e.__ytrX}px`;
  });
})();
