// The Record Shop look for both services: a shop wall, records on wooden shelves, gig posters held by tape,
// a turntable for songs and a wooden television for videos. Everything is drawn in CSS, on YouTube's own elements.
// Shrikhand is the fat italic of 1970s record sleeves; Cabin has the plain, slightly hand cut letters of shop signs.
(() => {
  if (!window.__ytrLooks) return;
  const music = location.hostname === 'music.youtube.com';
  const { face, textFont, base } = window.__ytrLookParts;
  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;

  const WALL = 'radial-gradient(60% 80% at 20% -5%, #ffb56a80, transparent 70%), repeating-linear-gradient(90deg, transparent 0 118px, #0003 118px 120px), linear-gradient(#1d4a50, #0f2d32)';
  const PLANK = 'linear-gradient(#b8713f, #7c4422 45%, #4f2812)';
  const WOOD = 'repeating-linear-gradient(91deg, transparent 0 13px, #0000001f 13px 15px, transparent 15px 34px), linear-gradient(150deg, #c07a45, #7d4523 60%, #5a2f16)';
  const RECORD = 'radial-gradient(circle, #0b0b0c 0 3%, transparent 3.4%), radial-gradient(circle, #d8492a 0 17%, transparent 17.6%), repeating-radial-gradient(circle, #111 0 2px, #1d1d1f 2px 4px)';
  // Two knobs and the speaker cloth under the screen.
  const SET = `radial-gradient(circle 11px at 24px 50%, #e8dcc3 94%, transparent), radial-gradient(circle 11px at 58px 50%, #e8dcc3 94%, transparent), repeating-linear-gradient(90deg, transparent 0 5px, #0007 5px 8px) 100% 50% / 180px 18px no-repeat`;
  const ARM = svg(128, 100, '<defs><linearGradient id="m"><stop stop-color="#8d8d8d"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#777"/></linearGradient><radialGradient id="b" cx=".38" cy=".32"><stop stop-color="#fff"/><stop offset=".5" stop-color="#a8a8a8"/><stop offset="1" stop-color="#555"/></radialGradient></defs><path d="M112 19 91 66" stroke="#0006" stroke-width="3" transform="translate(3 4)"/><path d="M112 19 91 66" stroke="url(#b)" stroke-width="2.6"/><circle cx="112" cy="19" r="8" fill="url(#b)"/><path d="m88 64 6 2.600-3.500 8-6-2.600z" fill="#1a1a1a"/><circle cx="113" cy="84" r="7" fill="url(#b)"/>');
  const BARS = svg(240, 40, Array.from({ length: 40 }, (_, i) => `<path d="M${i * 6 + 1} 40V${40 - 8 - (i * 17 % 29)}h4v40z" fill="#8dff9b"/>`).join(''));

  const NOTES = `
    /* Comments are notes on paper. */
    ytd-comment-thread-renderer {
      --yt-spec-text-primary: #15120f; --ytmusic-text-primary: #15120f; --ytmusic-text-secondary: #54452c; --yt-spec-text-secondary: #54452c; --yt-spec-icon-active-other: #15120f; --yt-spec-icon-inactive: #15120f; --yt-spec-call-to-action: #0b4a8f; --yt-spec-10-percent-layer: #15120f40; --yt-spec-badge-chip-background: #15120f1f;
      --yt-sys-color-baseline--text-primary: #15120f; --yt-sys-color-baseline--text-secondary: #54452c; --yt-sys-color-baseline--call-to-action: #0b4a8f; --yt-sys-color-baseline--additive-background: #15120f1f; --yt-sys-color-baseline--outline: #15120f40;
      background: var(--ytr-paper); color: #15120f; padding: 16px 18px 8px; margin-bottom: 16px !important; border-radius: 2px; box-shadow: 3px 5px 0 #0003; }
    ytd-comment-thread-renderer:nth-of-type(odd) { background: #ffd400; --yt-spec-text-secondary: #463a12; --yt-sys-color-baseline--text-secondary: #463a12; transform: rotate(-.4deg); }
    ytd-comment-thread-renderer:nth-of-type(even) { transform: rotate(.4deg); }
    ytd-comment-thread-renderer :is(#content-text, #content-text *, button, yt-icon, #vote-count-middle) { color: #15120f !important; }
    ytd-comment-thread-renderer :is(#author-text, #author-text *, #published-time-text, #published-time-text *) { color: inherit !important; }
    ytd-comment-thread-renderer #content-text a { color: #0b4a8f !important; }`;

  const LOOK = `
    ${face('Shrikhand', 400, 'shrikhand/v17/a8IbNovtLWfR7T7bMJwrA4KR', 'shrikhand/v17/a8IbNovtLWfR7T7bMJwrDYKR4zg')}
    ${face('Cabin', '400 700', 'cabin/v35/u-4i0qWljRw-PfU81xCKCpdpbgZJl6Xvqdns', 'cabin/v35/u-4i0qWljRw-PfU81xCKCpdpbgZJl6Xvp9nsBXw')}
    ${textFont('Cabin, "Segoe UI", sans-serif')}
    html {
      --ytr-acc: #ffd400; --ytr-accfg: #15120f; --ytr-frame: #0c2428; --ytr-soft: #22494f; --ytr-field: #173a40; --ytr-tile: #0c2428b3; --ytr-r: 3px; --ytr-btn: 4px;
      --ytr-disp: Shrikhand, Cabin, serif; --ytr-paper: #f2e4c4; background: #0f2d32 !important; scrollbar-color: #d3c9b2 transparent; }
    ytr-controls { --on: #ffd400; --onfg: #15120f; --bg: #173a40; --accent: #ffd400; }`;

  const LOOK_MUSIC = `
    html {
      --ytmusic-background: transparent; --ytmusic-general-background-a: transparent; --ytmusic-general-background-c: transparent;
      --ytmusic-player-page-background: transparent; --ytmusic-nav-bar: #0c2428; --ytmusic-player-bar-background: #0c2428;
      --ytmusic-guide-divider: transparent; --ytmusic-divider: #f8eed926; --ytmusic-text-primary: #f8eed9; --ytmusic-text-secondary: #d3c9b2;
      --ytmusic-menu-popup-background: #173a40; --ytmusic-dialog-background-color: #173a40; --ytmusic-search-background: #173a40;
      --ytmusic-play-pause-button-background: #ffd400; --ytmusic-responsive-header-primary-button-background: #ffd400;
    }
    body { background: transparent !important; }
    html:not([data-ytr-bg]) ytmusic-app::before { content: ""; position: fixed; inset: 0; z-index: -1; background: ${WALL}; }
    ytmusic-browse-response .background-gradient { background: none !important; } .immersive-background.ytmusic-browse-response { display: none !important; }
    ytmusic-player-page { background: ${WALL} !important; }
    ytmusic-search-box #input-box, ytmusic-search-box .search-box, ytmusic-chip-cloud-chip-renderer a, ytmusic-chip-cloud-chip-renderer .ytmusic-chip-cloud-chip-renderer { border-radius: 4px !important; }

    .title.ytmusic-carousel-shelf-basic-header-renderer { font: 400 32px/1.25 var(--ytr-disp) !important; }
    .title.ytmusic-responsive-header-renderer, .title.ytmusic-immersive-header-renderer, .title.ytmusic-header-renderer { font-family: var(--ytr-disp) !important; font-weight: 400 !important; }

    /* Records on a shelf. The plank belongs to each cover, so it moves with the row. */
    ytmusic-carousel ytmusic-two-row-item-renderer .image-wrapper { position: relative; isolation: isolate; overflow: visible !important; margin-bottom: 26px; }
    ytmusic-carousel ytmusic-two-row-item-renderer .image-wrapper::after { content: ""; position: absolute; left: -12px; right: -12px; top: 100%; height: 16px; background: ${PLANK}; box-shadow: 0 10px 12px #0006; pointer-events: none; }
    ytmusic-carousel ytmusic-two-row-item-renderer[aspect-ratio="MUSIC_TWO_ROW_ITEM_THUMBNAIL_ASPECT_RATIO_SQUARE"]:not(:has([thumbnail-crop="MUSIC_THUMBNAIL_CROP_CIRCLE"])) .image-wrapper::before { content: ""; position: absolute; z-index: -1; inset: 3%; border-radius: 50%; background: ${RECORD}; transform: translateX(12%); }
    ytmusic-carousel ytmusic-two-row-item-renderer:hover .image-wrapper::before { transform: translateX(30%) !important; }
    ytmusic-carousel ytmusic-two-row-item-renderer .image img { border-radius: 0 !important; }
    ytmusic-carousel ytmusic-two-row-item-renderer .title.ytmusic-two-row-item-renderer { display: block !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: fit-content; max-width: 100%; box-sizing: border-box; padding: 2px 8px 3px; border-radius: 2px; background: var(--ytr-paper); color: #15120f !important; font-weight: 700 !important; }
    ytmusic-carousel ytmusic-two-row-item-renderer:nth-child(3n + 1) .title.ytmusic-two-row-item-renderer { background: #ffd400; }
    ytmusic-carousel ytmusic-two-row-item-renderer:nth-child(3n) .title.ytmusic-two-row-item-renderer { background: #c92a19; color: #fff !important; }
    ytmusic-carousel ytmusic-two-row-item-renderer .title a { color: inherit !important; }

    /* The wall with today's posters. */
    .ytr-hero { min-height: 400px; padding-right: 50%; margin-bottom: 8px; }
    .ytr-hero h2 { position: relative; z-index: 1; margin-right: -26%; font: 400 clamp(46px, 6.6vw, 104px)/1.02 var(--ytr-disp); color: #f8eed9; -webkit-text-stroke: 12px #133339; paint-order: stroke fill; padding: 0 12px 10px 0; overflow: visible; pointer-events: none; }
    .ytr-hero p { max-width: 100%; color: #e6dcc6; }
    .ytr-hero .ytr-art { width: min(23%, 240px); aspect-ratio: .82; right: 26%; top: 92px; transform: rotate(-4deg); box-shadow: 5px 7px 0 #0000003b; background: radial-gradient(#000 30%, transparent 34%) 0 0 / 5px 5px, linear-gradient(#ec3a26, #ec3a26), var(--art) center / cover; background-blend-mode: soft-light, multiply, normal; }
    .ytr-hero .ytr-art2 { width: min(18%, 190px); right: 4%; top: 116px; transform: rotate(5deg); background: radial-gradient(#000 30%, transparent 34%) 0 0 / 5px 5px, var(--art) center / cover, #ff5c9a; background-blend-mode: soft-light, luminosity, normal; }
    .ytr-hero .ytr-art::before { content: ""; position: absolute; top: -13px; left: 34%; width: 84px; height: 26px; background: #ffe98acc; transform: rotate(-5deg); }
    .ytr-hero .ytr-art b { position: absolute; right: -10px; bottom: -10px; max-width: 90%; box-sizing: border-box; padding: 5px 10px 6px; background: #15120f; color: #fff; font: 400 16px/1.2 var(--ytr-disp); transform: rotate(6deg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ytr-hero .ytr-art2 b { background: #ffd400; color: #15120f; transform: rotate(-8deg); }
    .ytr-now { display: none; }

    ytmusic-player-bar.ytmusic-app { box-shadow: 0 -10px 0 #7c4422; }
    #progress-bar.ytmusic-player-bar, ytmusic-player-bar #progress-bar.ytmusic-player-bar:is(:hover, [focused]) { --paper-slider-active-color: #ff7a3d; --paper-progress-active-color: #ff7a3d; --paper-slider-container-color: #1f464c; --paper-progress-container-color: #1f464c; }
    @media (min-width: 936px) { ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar { background: #ffd400 !important; } }

    /* Tabs, lyrics and comments beside the player. */
    ytmusic-player-page tp-yt-paper-tab { border-radius: 4px 4px 0 0; }
    ytmusic-player-page tp-yt-paper-tab.iron-selected { background: var(--ytr-paper); color: #15120f !important; }
    ytmusic-player-page tp-yt-paper-tab.iron-selected .tab-content { color: #15120f !important; }
    ytmusic-player-page #selectionBar { display: none; }
    ytmusic-player-queue-item[selected] { background: #ffd400 !important; }
    ytmusic-player-queue-item[selected] :is(.song-title, .byline, .duration) { color: #15120f !important; }
    ytmusic-description-shelf-renderer[is-track-lyrics-page] .description { font-family: var(--ytr-disp) !important; font-weight: 400 !important; letter-spacing: 0; line-height: 1.36 !important; color: #f8eed9 !important; }
    ytmusic-description-shelf-renderer[is-track-lyrics-page] .description::first-line { color: #ffd400; }

    ${NOTES}
    ytmusic-comments ytd-comment-thread-renderer { margin-right: 10px; }
    ytmusic-comments div:nth-child(even) > ytd-comment-thread-renderer { background: var(--ytr-paper); transform: rotate(.4deg); }

    /* A song plays on the turntable. */
    @media (min-width: 936px) {
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #main-panel { flex-direction: column !important; justify-content: center; align-items: center; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #player { flex: none; width: min(100%, 68vh) !important; height: auto !important; aspect-ratio: 1.28; margin: 0 !important; border-radius: 12px; background: ${WOOD}; box-shadow: 0 6px 0 #45220f, 0 14px 0 #321709, 0 36px 44px #0009, inset 0 2px 0 #ffd9a866; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #player::after { content: ""; position: absolute; inset: 0; background: ${ARM} center / 100% 100%; pointer-events: none; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image { position: absolute; left: 4%; top: 6%; height: 88%; width: auto; aspect-ratio: 1; padding: 0; border-radius: 50%; background: ${RECORD}; box-shadow: 0 8px 18px #000b, 0 0 0 5px #9b9b9b; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image .thumbnail { position: absolute; inset: 32%; width: 36%; height: 36%; border-radius: 50%; overflow: hidden; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image::after { content: ""; position: absolute; inset: 3%; border-radius: 50%; background: conic-gradient(from 20deg, transparent 0 8%, #ffffff3b 13%, transparent 19% 57%, #ffffff30 63%, transparent 69%); }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #main-panel::before { content: ""; order: 1; flex: none; width: min(100%, 68vh); height: 44px; margin-top: 34px; border-radius: 6px; background: ${BARS} 6px 6px / auto 32px repeat-x #12301f; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #main-panel::after { content: var(--ytr-title, ""); order: 2; flex: none; max-width: 100%; margin-top: 12px; font: 400 clamp(26px, 3.4vw, 46px)/1.2 var(--ytr-disp); color: #f8eed9; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

      /* A video plays on the television. */
      ytmusic-player-page[player-page-open]:not([player-fullscreened])[video-mode] #player { overflow: visible; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened])[video-mode] #player::before { content: ""; position: absolute; z-index: -1; inset: -16px -16px -54px; border-radius: 16px; background: ${SET.replace('24px 50%', '30px calc(100% - 27px)').replace('58px 50%', '64px calc(100% - 27px)').replace('100% 50% /', 'calc(100% - 20px) calc(100% - 18px) /')}, ${WOOD}; box-shadow: 0 24px 36px #0008; }
    }
    @media (prefers-reduced-motion: no-preference) {
      ytmusic-carousel .image-wrapper::before { transition: transform .3s cubic-bezier(.2, .8, .2, 1); }
      /* In steps, so the page draws few frames. Runs only while a song plays in the window in use, see home.js. */
      html[ytr-live] ytmusic-player-page[player-page-open]:not([video-mode]) #song-image .thumbnail { animation: ytr-turn 4s steps(60) infinite; }
      html[ytr-live] ytmusic-player-page[player-page-open]:not([video-mode]) #main-panel::before { animation: ytr-bars 3s steps(12) infinite; }
    }
    @keyframes ytr-turn { to { transform: rotate(1turn); } }
    @keyframes ytr-bars { to { background-position: -186px 6px; } }`;

  const LOOK_YOUTUBE = `
    html, html[dark] {
      --yt-spec-base-background: transparent; --yt-spec-general-background-a: transparent; --yt-spec-raised-background: #173a40; --yt-spec-menu-background: #173a40;
      --yt-spec-text-primary: #f8eed9; --yt-spec-text-secondary: #d3c9b2; --yt-sys-color-baseline--text-primary: #f8eed9; --yt-sys-color-baseline--text-secondary: #d3c9b2; --yt-sys-color-baseline--base-background: transparent; }
    ytd-app { background: none !important; }
    html:not([data-ytr-bg]) ytd-app::before { content: ""; position: fixed; inset: 0; z-index: -1; background: ${WALL}; }
    #masthead #background.ytd-masthead, #frosted-glass.ytd-app { background: #0c2428 !important; backdrop-filter: none !important; }
    #masthead.ytd-app { box-shadow: 0 8px 0 #7c4422; }
    #guide[persistent] #guide-content.ytd-app, ytd-mini-guide-renderer, ytd-mini-guide-entry-renderer { background: transparent !important; }
    tp-yt-app-drawer#guide:not([persistent]) #guide-content.ytd-app { background: #0c2428 !important; }
    ytd-guide-entry-renderer[active] tp-yt-paper-item { background: #22494f !important; border-radius: 4px; }
    #cinematics-container, #cinematics-full-bleed-container { display: none !important; }

    ytd-watch-metadata h1 yt-formatted-string { font: 400 32px/1.25 var(--ytr-disp) !important; text-wrap: balance; }
    ytd-watch-metadata h1.ytd-watch-metadata { max-height: none; }
    #subscribe-button-shape button, ytd-watch-metadata #subscribe-button button { background: #ffd400 !important; color: #15120f !important; border-radius: 4px !important; }
    .ytp-play-progress, .ytp-swatch-background-color { background: #ff7a3d !important; }

    /* The video plays on a wooden television. */
    ytd-watch-flexy:not([fullscreen], [theater], [full-bleed-player]) #player.ytd-watch-flexy { position: relative; margin: 14px 0 60px; }
    ytd-watch-flexy:not([fullscreen], [theater], [full-bleed-player]) #player.ytd-watch-flexy::before { content: ""; position: absolute; inset: -12px -12px -46px; border-radius: 16px; background: ${SET.replace('24px 50%', '30px calc(100% - 23px)').replace('58px 50%', '64px calc(100% - 23px)').replace('100% 50% /', 'calc(100% - 20px) calc(100% - 14px) /')}, ${WOOD}; box-shadow: 0 18px 28px #0007; }

    /* Snapshots pinned to the wall. */
    .ytLockupViewModelContentImage yt-thumbnail-view-model, ytd-thumbnail a#thumbnail:not(#player-full-bleed-container *) { box-sizing: border-box; border: 6px solid #fffdf6; border-radius: 2px !important; box-shadow: 3px 4px 0 #0003; background: #fffdf6; }
    :is(ytd-rich-item-renderer, yt-lockup-view-model, ytd-video-renderer):nth-of-type(odd) :is(yt-thumbnail-view-model, a#thumbnail) { transform: rotate(-.8deg); }
    :is(ytd-rich-item-renderer, yt-lockup-view-model, ytd-video-renderer):nth-of-type(even) :is(yt-thumbnail-view-model, a#thumbnail) { transform: rotate(.8deg); }
    :is(ytd-rich-item-renderer, yt-lockup-view-model, ytd-video-renderer):hover :is(yt-thumbnail-view-model, a#thumbnail) { transform: none; }

    ${NOTES}
    ytd-comments-header-renderer #count { font: 400 28px/1.3 var(--ytr-disp) !important; } ytd-comments-header-renderer #count * { font: inherit !important; }`;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(base + LOOK + (music ? LOOK_MUSIC : LOOK_YOUTUBE));
  const { spotify } = window.__ytrLooks;
  window.__ytrLooks = { store: { name: 'Record Shop', sheet, dark: true }, spotify };
})();
