// The Spotify look for YouTube Music: colours and layout only, no page element is moved or replaced.
(() => {
  if (location.hostname !== 'music.youtube.com') return;

  const CSS = `
    html {
      --ytmusic-background: #121212; --ytmusic-general-background-a: #121212; --ytmusic-general-background-c: #121212;
      --ytmusic-player-page-background: #121212; --ytmusic-nav-bar: #000; --ytmusic-player-bar-background: #000;
      --ytmusic-guide-divider: transparent; --ytmusic-divider: #ffffff1a;
      --ytmusic-menu-popup-background: #282828; --ytmusic-dialog-background-color: #282828; --ytmusic-search-background: #282828;
      --ytmusic-play-pause-button-background: var(--ytr-art-accent, #1ed760);
      --ytmusic-responsive-header-primary-button-background: var(--ytr-art-accent, #1ed760);
      --ytr-gap: 8px; scrollbar-color: #ffffff4d transparent;
    }
    body { background: #121212 !important; }
    #guide-wrapper.ytmusic-app { background: #000 !important; }
    ytmusic-browse-response .background-gradient { background: linear-gradient(var(--ytr-art-tint, #1b5e3b), #121212 360px) !important; }
    ytmusic-player-page { background: radial-gradient(75% 55% at 50% 0%, var(--ytr-art-tint, transparent), transparent 72%), #121212 !important; }
    #nav-bar-background.ytmusic-app-layout, #mini-guide-background.ytmusic-app-layout { opacity: 1 !important; background: #000 !important; border: 0 !important; }
    #nav-bar-divider.ytmusic-app-layout { display: none; }
    ytr-controls { --on: var(--ytr-art-accent, #1ed760); --onfg: var(--ytr-art-fg, #000); --bg: #282828; --accent: var(--ytr-art-accent, #1ed760); }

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

    ytmusic-guide-entry-renderer tp-yt-paper-item { border-radius: 6px !important; }
    ytmusic-guide-entry-renderer[active] tp-yt-paper-item { background: #2a2a2a !important; }
    ytmusic-guide-entry-renderer[active] .guide-icon { color: var(--ytr-art-accent, #1ed760) !important; --yt-icon-color: var(--ytr-art-accent, #1ed760); }
    ytmusic-search-box #input-box, ytmusic-search-box .search-box { border-radius: 24px !important; background: #1f1f1f !important; border-color: transparent !important; }
    ytmusic-search-box:not([opened]) .search-box:hover { background: #2a2a2a !important; }
    ytmusic-search-box:focus-within .search-box { border-color: #fff !important; }
    ytmusic-chip-cloud-chip-renderer a, ytmusic-chip-cloud-chip-renderer .ytmusic-chip-cloud-chip-renderer { border-radius: 999px !important; }

    ytmusic-two-row-item-renderer:hover .image-wrapper img { transform: scale(1.03); }
    ytmusic-play-button-renderer { --ytmusic-play-button-icon-color: var(--ytr-art-fg, #000); }
    ytmusic-item-thumbnail-overlay-renderer ytmusic-play-button-renderer { background: var(--ytr-art-accent, #1ed760) !important; border-radius: 50%; }
    ytmusic-play-button-renderer .icon { color: var(--ytr-art-fg, #000) !important; transform: scale(.7); }

    .scroller { scrollbar-width: thin; scrollbar-color: #ffffff4d transparent; }
    /* Carousels have arrow buttons. The chips have none, so their bar shows while pointed at. */
    #items.ytmusic-carousel { scrollbar-width: none; }
    #chips.ytmusic-chip-cloud-renderer:not(:hover) { scrollbar-color: transparent transparent; }
    ytmusic-player-queue-item[selected] .song-title { color: var(--ytr-art-accent, #1ed760) !important; }
    ytmusic-player-queue-item { border-radius: 4px; --ytmusic-divider: transparent; }

    .repeat.ytmusic-player-bar, .shuffle.ytmusic-player-bar { position: relative; }
    ytmusic-player-bar:not([repeat-mode="NONE"], [repeat-mode="DISABLED"]) .repeat.ytmusic-player-bar,
    ytmusic-player-bar[shuffle-on] .shuffle.ytmusic-player-bar { color: var(--ytr-art-accent, #1ed760) !important; }
    ytmusic-player-bar:not([repeat-mode="NONE"], [repeat-mode="DISABLED"]) .repeat.ytmusic-player-bar::after,
    ytmusic-player-bar[shuffle-on] .shuffle.ytmusic-player-bar::after {
      content: ""; position: absolute; left: calc(50% - 2px); bottom: 1px; width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
    #progress-bar.ytmusic-player-bar { --paper-slider-active-color: #fff; --paper-progress-active-color: #fff; }
    ytmusic-player-bar #progress-bar.ytmusic-player-bar:hover, #progress-bar.ytmusic-player-bar[focused] { --paper-slider-active-color: var(--ytr-art-accent, #1ed760); --paper-progress-active-color: var(--ytr-art-accent, #1ed760); }
    ytmusic-player-bar:hover #progress-bar.ytmusic-player-bar, ytmusic-player-bar #progress-bar.ytmusic-player-bar[focused] { --paper-slider-knob-color: #fff; --paper-slider-knob-start-color: #fff; --paper-slider-knob-start-border-color: #fff; }

    @media (min-width: 936px) {
      ytmusic-app-layout[player-page-open]:not([player-fullscreened]) > ytmusic-player-page[slot="player-page"] {
        left: calc(var(--ytmusic-guide-width) + var(--ytr-gap)); width: calc(100vw - var(--ytmusic-guide-width) - 2 * var(--ytr-gap));
        height: calc(100vh - var(--ytmusic-nav-bar-height) - var(--ytmusic-player-bar-height) - var(--ytr-gap));
        border-radius: 8px; box-shadow: 0 0 0 16px #000; }

      /* Cover and title left, buttons above the progress bar in the middle, the rest right. */
      ytmusic-player-bar:not([player-fullscreened]) { --side: 30%; grid-template-columns: var(--side) minmax(0, 1fr) var(--side); grid-template-areas: "middle start end"; }
      ytmusic-player-bar:not([player-fullscreened]) .left-controls.ytmusic-player-bar { position: relative; justify-content: center; align-items: flex-start; padding-top: 6px; }
      ytmusic-player-bar:not([player-fullscreened]) .left-controls yt-icon-button.ytmusic-player-bar { margin: 0 8px; }
      ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar {
        width: 36px; height: 36px; border-radius: 50%; background: #fff !important; color: #000 !important; --yt-icon-button-icon-width: 26px; --yt-icon-button-icon-height: 26px; }
      ytmusic-player-bar:not([player-fullscreened]) .play-pause-button.ytmusic-player-bar:hover { background: var(--ytr-art-accent, #1ed760) !important; color: var(--ytr-art-fg, #000) !important; }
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
    }`;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);

  // YouTube's hover time assumes that the progress bar starts at the left edge of the window.
  // While the bar is dragged the event stays as it is, because the slider reads it too.
  const hovered = (e) => (sheet.disabled || e.buttons ? null : e.target.closest?.('ytmusic-player-bar:not([player-fullscreened]) #progress-bar'));
  addEventListener('mousemove', (e) => {
    const start = hovered(e)?.querySelector('#progressContainer')?.getBoundingClientRect().left;
    if (!(start > 1)) return;
    e.__ytrX = e.clientX;
    Object.defineProperty(e, 'clientX', { value: e.clientX - start });
  }, true);
  addEventListener('mousemove', (e) => {
    if (e.__ytrX) document.querySelector('ytmusic-player-bar #hover-time-info').style.left = `${e.__ytrX}px`;
  });

  window.__ytrLook = { label: 'YouTube Music look', name: 'Spotify', sheet };
})();
