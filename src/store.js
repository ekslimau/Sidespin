// The Record Shop look for both services: a shop wall, records on wooden shelves, gig posters held by tape,
// a turntable for songs and a wooden television for videos. Everything is drawn in CSS, on YouTube's own elements.
(() => {
  if (!window.__ytrLooks) return;
  const music = location.hostname === 'music.youtube.com';
  const { textFont, base } = window.__ytrLookParts;
  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;

  // As large as the window and placed from its corner, so every part that shows the wall shows the same one.
  const wall = (y = 0) => ['radial-gradient(60% 80% at 20% -5%, #ffb56a80, transparent 70%)', 'repeating-linear-gradient(90deg, transparent 0 118px, #0003 118px 120px)', 'linear-gradient(#1d4a50, #0f2d32)'].map((l) => `${l} 0 ${y}px / 100vw 100vh`).join(', ');
  const WALL = wall();
  const PLANK = 'linear-gradient(#b8713f, #7c4422 45%, #4f2812)';
  const WOOD = 'repeating-linear-gradient(91deg, transparent 0 13px, #0000001f 13px 15px, transparent 15px 34px), linear-gradient(150deg, #c07a45, #7d4523 60%, #5a2f16)';
  const RECORD = 'radial-gradient(circle, #0b0b0c 0 3%, transparent 3.4%), radial-gradient(circle, #d8492a 0 17%, transparent 17.6%), repeating-radial-gradient(circle, #111 0 2px, #1d1d1f 2px 4px)';
  // Two knobs and the speaker cloth under the screen.
  const SET = `radial-gradient(circle 11px at 24px 50%, #e8dcc3 94%, transparent), radial-gradient(circle 11px at 58px 50%, #e8dcc3 94%, transparent), repeating-linear-gradient(90deg, transparent 0 5px, #0007 5px 8px) 100% 50% / 180px 18px no-repeat`;
  const ARM = svg(128, 100, '<defs><linearGradient id="m"><stop stop-color="#8d8d8d"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#777"/></linearGradient><linearGradient id="k" x2="1" y2="1"><stop stop-color="#e8e8e8"/><stop offset=".3" stop-color="#808080"/><stop offset=".5" stop-color="#f2f2f2"/><stop offset=".72" stop-color="#7c7c7c"/><stop offset="1" stop-color="#dcdcdc"/></linearGradient><radialGradient id="b" cx=".38" cy=".32"><stop stop-color="#fff"/><stop offset=".45" stop-color="#a8a8a8"/><stop offset="1" stop-color="#555"/></radialGradient><filter id="s" x="-1" y="-1" width="3" height="3"><feDropShadow dx="1.8" dy="2.4" stdDeviation="1.3" flood-opacity=".55"/></filter></defs><g filter="url(#s)" transform="rotate(20 110.700 18)"><rect x="109.800" y="17" width="1.800" height="58" rx=".9" fill="url(#m)"/><rect x="107.200" y="70" width="7" height="9" rx=".8" fill="#1d1d1d"/><circle cx="110.700" cy="17.500" r="8" fill="url(#b)"/></g><circle cx="113.300" cy="85" r="7" fill="url(#k)" filter="url(#s)"/>');
  // Lit segments of a level meter, 3 on and 2 off.
  const METER = svg(260, 34, Array.from({ length: 26 }, (_, i) => { const n = Math.max(1, Math.round((.25 + .7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .45))) * 6)); return Array.from({ length: n }, (_, k) => `<path d="M${i * 10} ${31 - k * 5}h7v3h-7z" fill="#8dff9b"/>`).join(''); }).join(''));

  // For the phone layout in android/src/looks.js.
  Object.assign(window.__ytrLookParts, { WALL, PLANK, WOOD, RECORD, SET, ARM });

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
    ${textFont('var(--ytr-text)')}
    html {
      --ytr-acc: #ffd400; --ytr-accfg: #15120f; --ytr-frame: #0c2428; --ytr-soft: #22494f; --ytr-field: #173a40; --ytr-tile: #0c2428b3; --ytr-r: 3px; --ytr-btn: 4px;
      font-synthesis: none; --ytr-paper: #f2e4c4; background: #0f2d32 !important; scrollbar-color: #d3c9b2 #153a40; }
    ytr-controls { --on: #ffd400; --onfg: #15120f; --bg: #173a40; --accent: #ffd400; --round: 4px; }`;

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
    ytmusic-player-page { background: ${wall(-64)} !important; }
    ytmusic-search-box #input-box, ytmusic-search-box .search-box { border-radius: 4px !important; background: #0c2428 !important; }
    /* One wall behind the whole window. The bars show the same wall, so the page disappears under them. */
    html:not([data-ytr-bg]) :is(#nav-bar-background.ytmusic-app-layout, #mini-guide-background.ytmusic-app-layout, #guide-wrapper.ytmusic-app) { background: ${WALL} !important; }
    @media (min-width: 1100px) {
      ytmusic-app-layout:has(> ytmusic-nav-bar[guide-collapsed]) { --ytmusic-guide-width: 0px !important; }
      ytmusic-nav-bar[guide-collapsed] { box-sizing: border-box; gap: 0; }
      ytmusic-nav-bar[guide-collapsed] .left-content.ytmusic-nav-bar { flex: none; width: 156px !important; }
      ytmusic-nav-bar[guide-collapsed] .right-content.ytmusic-nav-bar { display: contents; }
      ytmusic-nav-bar[guide-collapsed] ytr-controls { order: 1; flex: none; margin: 0; }
      ytmusic-nav-bar[guide-collapsed] .center-content.ytmusic-nav-bar { position: static; order: 2; flex: 1; justify-content: flex-end; margin: 0 12px 0 290px; min-width: 0; }
      ytmusic-nav-bar[guide-collapsed] ytmusic-search-box { flex: 1; max-width: 360px; margin: 0; }
      ytmusic-nav-bar[guide-collapsed] ytmusic-search-box[opened] { max-width: 480px; }
      ytmusic-nav-bar[guide-collapsed] .right-content > :not(ytr-controls) { order: 3; flex: none; }
      ytmusic-app-layout:has(> ytmusic-nav-bar[guide-collapsed]) > #mini-guide-background { display: none; }
      ytmusic-app-layout:has(> ytmusic-nav-bar[guide-collapsed]) > #mini-guide { position: fixed; z-index: 6; top: 12px; left: 446px; width: auto; height: 40px; background: none; }
      #mini-guide-spacer, #mini-guide ytmusic-guide-signin-promo-renderer { display: none; }
      #mini-guide :is(ytmusic-guide-renderer, #sections, ytmusic-guide-section-renderer) { height: auto !important; width: auto !important; padding: 0 !important; margin: 0 !important; }
      #mini-guide #items { display: flex; padding: 0 !important; overflow: visible; }
      #mini-guide ytmusic-guide-entry-renderer { width: auto !important; }
      #mini-guide tp-yt-paper-item { width: auto !important; height: 40px !important; min-height: 40px !important; padding: 0 13px !important; border-radius: 4px !important; justify-content: center; }
      #mini-guide tp-yt-paper-item:hover { background: #22494f; }
      #mini-guide .guide-icon { display: none; }
      #mini-guide .title { font-size: 15px !important; line-height: 40px !important; font-weight: 700 !important; }
      #mini-guide ytmusic-guide-entry-renderer[active] tp-yt-paper-item { background: none !important; box-shadow: inset 0 -3px 0 #ffd400; border-radius: 0 !important; }
      ytmusic-app-layout:has(> ytmusic-nav-bar[guide-collapsed]) > #content > * { --ytmusic-content-width: calc(100vw - 128px); }
    }
    ytmusic-chip-cloud-chip-renderer a, ytmusic-chip-cloud-chip-renderer .ytmusic-chip-cloud-chip-renderer { border-radius: 4px !important; }

    .title.ytmusic-carousel-shelf-basic-header-renderer { font: 400 30px/1.25 var(--ytr-disp) !important; letter-spacing: -.02em; }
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

    /* The wall with today's posters, and the first records on a shelf below. */
    .ytr-hero { display: block; min-height: 0; padding: 18px 40px 0 56px; margin-bottom: 26px; }
    .ytr-hero-text { display: block; position: relative; min-height: 372px; }
    .ytr-hero h2 { position: relative; z-index: 1; max-width: min(7.6em, 78%); font: 400 calc(clamp(54px, 8.6vw, 128px) * var(--fit, 1))/1 var(--ytr-disp); letter-spacing: var(--ytr-track); color: #f8eed9; -webkit-text-stroke: 12px #133339; paint-order: stroke fill; padding: 6px 10px .2em 6px; margin-left: -6px; overflow: hidden; text-wrap: balance; pointer-events: none; }
    .ytr-hero p { max-width: 46%; margin: 8px 0 16px; font-size: 17px; color: #e6dcc6; }
    .ytr-hero-now { display: flex; gap: 14px; align-items: center; }
    .ytr-hero-now button { min-height: 48px; }
    .ytr-meter { display: block; width: 260px; height: 46px; border-radius: 6px; background: ${METER} center / calc(100% - 14px) 34px no-repeat #12301f; }
    /* A poster is one ink on paper: the photo loses its colours, the ink shows through, and a screen of dots covers it. */
    .ytr-hero .ytr-art, .ytr-poster { --ink: #e8301c; position: absolute; background: none; filter: drop-shadow(5px 7px 0 #0000003b); }
    .ytr-hero .ytr-art { width: min(25%, 290px); aspect-ratio: .86; right: 24%; top: 30px; transform: rotate(-5deg); }
    .ytr-hero .ytr-art2 { --ink: #ff5b8f; width: min(20%, 225px); right: 3.5%; top: 66px; transform: rotate(6deg); }
    :is(.ytr-art, .ytr-poster) > i { position: absolute; inset: 0; background: var(--ink); clip-path: polygon(1% 2%, 34% 0, 67% 2%, 99% 0, 100% 48%, 98% 99%, 60% 98%, 28% 100%, 0 98%, 2% 52%); }
    :is(.ytr-art, .ytr-poster) > i::before { content: ""; position: absolute; inset: 0; background: var(--art) center / cover; filter: grayscale(1) brightness(1.5) contrast(1.5); mix-blend-mode: multiply; }
    :is(.ytr-art, .ytr-poster) > i::after { content: ""; position: absolute; inset: 0; background: radial-gradient(#000 30%, transparent 34%) 0 0 / 5px 5px; mix-blend-mode: soft-light; }
    :is(.ytr-art, .ytr-poster)::before { content: ""; position: absolute; z-index: 1; top: -13px; left: 34%; width: 88px; height: 27px; background: #ffe98acc; transform: rotate(-5deg); }
    .ytr-hero .ytr-art b { position: absolute; z-index: 1; right: -8px; bottom: -10px; max-width: 105%; box-sizing: border-box; padding: 5px 10px; background: #15120f; color: #fff; font: 400 16px/1.25 var(--ytr-disp); transform: rotate(8deg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ytr-hero .ytr-art2 b { background: #ffd400; color: #15120f; transform: rotate(-9.6deg); }
    .ytr-shelf { position: relative; display: flex; justify-content: space-between; gap: 44px; padding-top: 24px; margin-bottom: 52px; }
    .ytr-shelf::after { content: ""; position: absolute; left: -32px; right: -16px; bottom: -26px; height: 26px; background: repeating-linear-gradient(91deg, transparent 0 9px, #0002 9px 11px, transparent 11px 27px), ${PLANK}; box-shadow: 0 18px 24px #0008; pointer-events: none; }
    .ytr-shelf button { position: relative; flex: 1 1 0; min-width: 0; max-width: 400px; aspect-ratio: 1; padding: 0; background: none; border-radius: 0; isolation: isolate; }
    .ytr-shelf button:hover { filter: none; z-index: 1; }
    .ytr-shelf button::before { content: ""; position: absolute; z-index: -1; inset: 3%; border-radius: 50%; background: ${RECORD}; transform: translateX(12%); }
    .ytr-shelf i { position: absolute; inset: 0; background: var(--art) center / cover; box-shadow: inset 0 1px 0 #fff5, 8px 4px 16px #0009; }
    .ytr-shelf button:is(:hover, :focus-visible)::before { transform: translateX(38%); }
    .ytr-shelf button:is(:hover, :focus-visible) i { transform: translateY(-10px); }
    @media (max-width: 900px) { .ytr-hero { padding-inline: 22px; } .ytr-hero h2 { max-width: 100%; } .ytr-hero .ytr-art { top: 120px; right: 6%; } .ytr-hero .ytr-art2, .ytr-shelf button:nth-child(4) { display: none; } .ytr-shelf { gap: 28px; } .ytr-hero .ytr-meter { width: 150px; } }
    @media (max-width: 600px) { .ytr-hero .ytr-meter, .ytr-shelf button:nth-child(3) { display: none; } .ytr-hero p { max-width: 55%; } }
    .ytr-now { display: none; }

    ytmusic-player-bar.ytmusic-app { box-shadow: 0 -10px 0 #7c4422; }
    #progress-bar.ytmusic-player-bar, ytmusic-player-bar #progress-bar.ytmusic-player-bar:is(:hover, [focused]) { --paper-slider-active-color: #ff7a3d; --paper-progress-active-color: #ff7a3d; --paper-slider-container-color: #1f464c; --paper-progress-container-color: #1f464c; }
    @media (min-width: 936px) { ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar { width: 48px !important; height: 48px !important; background: #ffd400 !important; } ytmusic-player-bar:not([player-fullscreened]) .left-controls.ytmusic-player-bar { padding-top: 2px; } }

    /* Tabs, lyrics and comments beside the player. */
    ytmusic-player-page tp-yt-paper-tab { flex: none !important; min-width: 0; height: 42px; border-radius: 4px; }
    ytmusic-player-page tp-yt-paper-tab .tab-content { text-transform: none !important; font-size: 15px !important; font-weight: 700 !important; letter-spacing: 0 !important; color: #f8eed9 !important; }
    ytmusic-player-page tp-yt-paper-tab[aria-disabled="true"] .tab-content { opacity: .55; }
    ytmusic-player-page .tab-header-container { --ytmusic-divider: transparent; border-bottom: 0 !important; }
    #automix[checked] #toggleBar { background: #ffd400 !important; opacity: .45; } #automix[checked] #toggleButton { background: #ffd400 !important; }
    ytmusic-chip-cloud-chip-renderer[is-selected] a, .ytmusic-queue-header-renderer ytmusic-chip-cloud-chip-renderer a, ytmusic-queue-header-renderer ytmusic-chip-cloud-chip-renderer a { background: #ffd400 !important; color: #15120f !important; }
    ytmusic-chip-cloud-chip-renderer[is-selected] a *, ytmusic-queue-header-renderer ytmusic-chip-cloud-chip-renderer a * { color: #15120f !important; }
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
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #main-panel { --deck: min(52vh, 36vw, 100%); display: grid !important; grid-template-columns: var(--deck); justify-content: center; align-content: center; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #player { grid-area: 1 / 1; z-index: 1; width: 100% !important; height: auto !important; aspect-ratio: 1.28; margin: 0 !important; border-radius: 12px; background: ${WOOD}; box-shadow: 0 6px 0 #45220f, 0 14px 0 #321709, 0 36px 44px #0009, inset 0 2px 0 #ffd9a866; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) .ytr-poster { --ink: #ff5b8f; --art: var(--ytr-song); display: block; position: relative; grid-area: 1 / 1; align-self: start; justify-self: end; width: 46%; aspect-ratio: .8; margin: -9% -11% 0 0; transform: rotate(9deg); }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) .ytr-deck { display: block; text-align: center; color: #f8eed9; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #player::after { content: ""; position: absolute; inset: 0; background: ${ARM} center / 100% 100%; pointer-events: none; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image { position: absolute; left: 4%; top: 6%; height: 88%; width: auto; aspect-ratio: 1; padding: 0; border-radius: 50%; background: ${RECORD}; box-shadow: 0 8px 18px #000b, 0 0 0 5px #9b9b9b; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image .thumbnail { position: absolute; inset: 32%; width: 36%; height: 36%; border-radius: 50%; overflow: hidden; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened]):not([video-mode]) #song-image::after { content: ""; position: absolute; inset: 3%; border-radius: 50%; background: conic-gradient(from 20deg, transparent 0 8%, #ffffff3b 13%, transparent 19% 57%, #ffffff30 63%, transparent 69%); }
      .ytr-deck .ytr-meter { width: 100%; margin-top: 34px; }
      .ytr-deck h2 { margin: 14px 0 0; padding-bottom: .1em; font: 400 clamp(26px, 3.4vw, 46px)/1.3 var(--ytr-disp); letter-spacing: -.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ytr-deck p { margin: 2px 0 0; font-size: 17px; color: #e6dcc6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

      /* A video plays on the television. */
      ytmusic-player-page[player-page-open]:not([player-fullscreened])[video-mode] #player { overflow: visible; }
      ytmusic-player-page[player-page-open]:not([player-fullscreened])[video-mode] #player::before { content: ""; position: absolute; z-index: -1; inset: -16px -16px -54px; border-radius: 16px; background: ${SET.replace('24px 50%', '30px calc(100% - 27px)').replace('58px 50%', '64px calc(100% - 27px)').replace('100% 50% /', 'calc(100% - 20px) calc(100% - 18px) /')}, ${WOOD}; box-shadow: 0 24px 36px #0008; }
    }
    @media (prefers-reduced-motion: no-preference) {
      ytmusic-carousel .image-wrapper::before, .ytr-shelf button::before, .ytr-shelf i { transition: transform .3s cubic-bezier(.2, .8, .2, 1); }
      /* In steps: 15 frames a second instead of the screen's full rate (145 on a gaming monitor). Runs only while a song plays in the window in use, see home.js. */
      @media (min-width: 936px) { html[ytr-live] ytmusic-player-page[player-page-open]:not([video-mode]) #song-image .thumbnail { animation: ytr-turn 4s steps(60) infinite; } }
    }
    @keyframes ytr-turn { to { transform: rotate(1turn); } }`;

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
    html:not([data-ytr-bg]) #masthead #background.ytd-masthead, html:not([data-ytr-bg]) #frosted-glass.ytd-app { background: ${WALL} !important; }
    [class*="ytSearchboxComponentInputBox"], [class*="ytSearchboxComponentSearchButton"] { background: #0c2428 !important; border-color: #f8eed938 !important; }
    [class*="ytSearchboxComponentInputBox"] { border-radius: 4px 0 0 4px !important; } [class*="ytSearchboxComponentSearchButton"] { border-radius: 0 4px 4px 0 !important; }

    ytd-watch-metadata h1 yt-formatted-string { font: 400 28px/1.25 var(--ytr-disp) !important; letter-spacing: -.02em; text-wrap: balance; }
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
