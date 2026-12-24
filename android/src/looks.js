// The desktop looks on a phone: the choice of look, and what the narrow pages need on top of store.js, spotify.js and youtube.js.
// The app keeps the choice and sends it through __ytrApp. The copy in localStorage is there for the first paint.
(() => {
  const looks = window.__ytrLooks;
  if (window.top !== window || !looks) return;
  const music = location.hostname === 'music.youtube.com';
  const { WALL, PLANK, WOOD, RECORD, SET, ARM } = window.__ytrLookParts;
  const root = () => document.documentElement;

  const DECK = 'html[ytr-look="store"] ytmusic-player-page[player-page-open]:not([video-mode])';
  const MUSIC = `
    html:not([ytr-look="original"]) .title.ytmusic-carousel-shelf-basic-header-renderer { font-size: 23px !important; line-height: 1.3 !important; }
    html:not([ytr-look="original"]) ytmusic-search-box:not([opened]) .search-box { background: none !important; }
    html:not([ytr-look="original"]) .ytr-hero { min-height: 0; padding: 20px 16px 0; margin-bottom: 20px; }
    html:not([ytr-look="original"]) .ytr-hero h2 { max-width: 100%; font-size: calc(52px * var(--fit, 1)); } html[ytr-look="store"] .ytr-hero h2 { -webkit-text-stroke-width: 8px; }
    html[ytr-look="spotify"] .ytr-hero { min-height: 260px; } html[ytr-look="spotify"] .ytr-hero h2 { font-size: 40px; }
    html[ytr-look="store"] .ytr-hero-text { min-height: 0; } html[ytr-look="store"] .ytr-hero p { max-width: 100%; margin: 4px 0 12px; }
    html[ytr-look="store"] .ytr-shelf { gap: 34px; margin-bottom: 30px; } html[ytr-look="store"] .ytr-shelf::after { left: -16px; right: -16px; height: 18px; bottom: -18px; }
    html[ytr-look="store"] #side-panel.ytmusic-player-page { background: #133a40 !important; box-shadow: 0 -8px 0 #7c4422; }
    html[ytr-look="store"] ytmusic-player-page { background: ${WALL} !important; }
    html:not([ytr-look="original"]) ytmusic-player-page .background-image { display: none; }

    /* The turntable, as wide as the cover was. */
    ${DECK} #player { overflow: visible !important; width: calc(100% - 48px) !important; margin-inline: auto !important; flex: none !important; min-height: 0 !important; height: calc(78.1vw - 37px) !important; border-radius: 12px; background: ${WOOD} !important; box-shadow: 0 5px 0 #45220f, 0 11px 0 #321709, 0 26px 32px #0009, inset 0 2px 0 #ffd9a866; }
    ${DECK} #player::after { content: ""; position: absolute; inset: 0; background: ${ARM} center / 100% 100%; pointer-events: none; }
    ${DECK} #song-image { position: absolute !important; left: 4% !important; top: 6% !important; height: 88% !important; width: auto !important; aspect-ratio: 1; padding: 0 !important; border-radius: 50%; background: ${RECORD}; box-shadow: 0 6px 14px #000b, 0 0 0 4px #9b9b9b; }
    ${DECK} #song-image .thumbnail { position: absolute; inset: 30%; width: 40% !important; height: 40% !important; border-radius: 50%; overflow: hidden; }
    ${DECK} #song-image::after { content: ""; position: absolute; inset: 3%; border-radius: 50%; background: conic-gradient(from 20deg, transparent 0 8%, #ffffff3b 13%, transparent 19% 57%, #ffffff30 63%, transparent 69%); }
    @media (prefers-reduced-motion: no-preference) { html[ytr-live] ytmusic-player-page[player-page-open]:not([video-mode]) #song-image .thumbnail { animation: ytr-turn 4s steps(48) infinite; } }

    /* One panel for each list of songs, not one box for each song. */
    html:not([ytr-look="original"]) ytmusic-carousel:has(ytmusic-responsive-list-item-renderer) { width: auto !important; margin: 10px 16px 28px !important; padding: 12px 0; border-radius: var(--ytr-r); background: var(--ytr-panel); }
    html:not([ytr-look="original"]) ytmusic-carousel ytmusic-responsive-list-item-renderer { width: calc(100vw - 40px) !important; box-sizing: border-box; padding: 0 4px 0 12px !important; background: none !important; }
    html:not([ytr-look="original"]) { --ytr-panel: #ffffff14; } html[ytr-look="store"] { --ytr-panel: #0c2428; }
    html[ytr-look="store"] ytmusic-carousel:has(ytmusic-responsive-list-item-renderer) { border-radius: 4px 4px 0 0; box-shadow: 0 8px 0 #7c4422, 0 18px 18px #0005; }

    /* Artist and plays, whole. The album beside them would cut both short. */
    html:not([ytr-look="original"]) ytmusic-carousel ytmusic-responsive-list-item-renderer .secondary-flex-columns > .flex-column:nth-of-type(n + 2) { display: none; }
    /* The tabs share the width of the screen, and the name of the song stands in the middle like the rest. */
    html:not([ytr-look="original"]) ytmusic-player-page tp-yt-paper-tab { flex: 1 1 0 !important; min-width: 0 !important; padding: 0 2px !important; height: 48px; }
    html:not([ytr-look="original"]) ytmusic-player-page tp-yt-paper-tab .tab-content { justify-content: center; font-size: 15px !important; font-weight: 700 !important; letter-spacing: 0 !important; text-transform: none !important; }
    html:not([ytr-look="original"]) ytmusic-player-controls .content-info-wrapper, html:not([ytr-look="original"]) ytmusic-player-controls .byline-wrapper { text-align: center !important; justify-content: center !important; align-items: center !important; }
    html:not([ytr-look="original"]) ytmusic-player-controls :is(.title, .byline) { text-align: center !important; margin-inline: auto !important; }

    .ytr-lyrics { padding: 12vh 20px 40vh !important; } .ytr-lyrics.ytr-plain { padding-top: 16px !important; }
    .ytr-lyrics button { font-size: 27px; padding: 9px 0; }`;

  const VIDEO = `
    html:not([ytr-look="original"]) :is(ytm-mobile-topbar-renderer, .mobile-topbar-header-background, ytm-feed-filter-chip-bar-renderer, .chip-bar, ytm-pivot-bar-renderer) { background: var(--ytr-frame) !important; border: 0 !important; }
    html:not([ytr-look="original"]) :is(body, ytm-app, ytm-watch, ytm-browse, .page-container, .watch-below-the-player, .rich-grid-renderer-contents) { background-color: transparent !important; }
    html:not([ytr-look="original"]) :is(ytm-app, .page-container) { font-weight: 650; }
    html:not([ytr-look="original"]) ytm-watch::before, html:not([ytr-look="original"]) :is(ytm-watch, .watch-below-the-player)::after { background: none !important; }
    html:not([ytr-look="original"]) :is(.player-cinematics, ytm-watch canvas) { display: none !important; }
    html:not([ytr-look="original"]) .ytVideoMetadataViewModelTitle, html:not([ytr-look="original"]) .ytVideoMetadataViewModelTitle * { font: 400 21px/1.28 var(--ytr-disp) !important; letter-spacing: -.02em; white-space: normal !important; }
    html:not([ytr-look="original"]) .ytVideoMetadataViewModelTitle { max-height: none !important; -webkit-line-clamp: 3 !important; }
    html:not([ytr-look="original"]) ytm-chip-cloud-chip-renderer[aria-selected="true"], html:not([ytr-look="original"]) ytm-chip-cloud-chip-renderer.selected { --yt-spec-static-overlay-background-solid: var(--ytr-acc); }
    html:not([ytr-look="original"]) ytm-pivot-bar-item-renderer [aria-selected="true"] { color: var(--ytr-acc) !important; }
    html[ytr-look="spotify"] { --ytr-disp: Gabarito; background: radial-gradient(130% 420px at 50% 0, #14452c, transparent) #121212 !important; }
    html[ytr-look="spotify"] .ytVideoMetadataViewModelTitle * { font-weight: 800 !important; }
    html[ytr-look="seasonal"] { --ytr-frame: var(--ytr-top); --ytr-acc: #f2f5f3; }

    html[ytr-look="store"] body::before { content: ""; position: fixed; inset: 0; z-index: -1; background: ${WALL}; }
    html[ytr-look="store"] ytm-mobile-topbar-renderer { box-shadow: none; }
    html[ytr-look="store"] ytm-pivot-bar-renderer { box-shadow: 0 -6px 0 #7c4422; }
    html[ytr-look="store"] :is(ytm-rich-item-renderer, ytm-video-with-context-renderer) { padding: 6px 12px 0; box-sizing: border-box; }
    /* The controls of the television, under its screen. */
    html[ytr-look="store"] .watch-below-the-player::before { content: "" !important; display: block !important; position: static !important; height: 44px !important; margin: 0 0 6px !important; border-radius: 0 !important; width: 100% !important; clip-path: none !important; background: ${SET.replace('100% 50% /', 'calc(100% - 20px) 50% /')}, ${WOOD} !important; box-shadow: 0 8px 14px #0007, inset 0 2px 0 #ffd9a866; }
    html[ytr-look="store"] yt-video-metadata-carousel-view-model { background: var(--ytr-paper) !important; border-radius: 2px !important; transform: rotate(-.5deg); box-shadow: 3px 5px 0 #0003; }
    html[ytr-look="store"] yt-video-metadata-carousel-view-model * { color: #15120f !important; }
    html[ytr-look="store"] yt-subscribe-button-view-model button { background: #ffd400 !important; color: #15120f !important; border-radius: 4px !important; }`;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(music ? MUSIC : VIDEO);

  let look = localStorage.getItem('ytr-look');
  const use = (id) => {
    look = looks[id] ? id : 'original';
    localStorage.setItem('ytr-look', look);
    for (const [name, l] of Object.entries(looks)) l.sheet.disabled = name !== look;
    root()?.setAttribute('ytr-look', look);
    // The app is always dark. The mobile site does not carry the mark that the shared styles look for.
    if (!music) root()?.setAttribute('dark', '');
    window.__ytrFonts.apply(look);
    window.__ytrHome?.();
  };
  document.adoptedStyleSheets.push(...Object.values(looks).map((l) => l.sheet), sheet);
  use(look || 'store');
  document.addEventListener('DOMContentLoaded', () => use(look));

  document.addEventListener('DOMContentLoaded', () => window.ytrHost?.postMessage('{"hello":true}'));
  window.__ytrApp = (s) => {
    if (s.look !== look) use(s.look);
    window.__ytrPageSettings(s);
  };
})();
