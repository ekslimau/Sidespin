// Page tweaks that run before YouTube's own scripts.
(() => {
  if (!location.hostname.endsWith('youtube.com')) return;

  // YouTube Music opens a "Leave site?" dialog when Ctrl+1 is pressed while a song plays.
  if (location.hostname === 'music.youtube.com') {
    window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);
  }

  // YouTube's volume slider is linear, so its lowest steps still sound loud; YouTube Music already curves it.
  // Match YouTube Music's curve on www.youtube.com while returning the linear value so YouTube's slider stays put.
  if (location.hostname === 'www.youtube.com') {
    const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
    if (desc?.get && desc?.set) {
      const linear = new WeakMap();
      const curve = (x) => (Math.pow(16, x) - 1) / 15;
      const uncurve = (y) => Math.log(1 + 15 * y) / Math.log(16);
      Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
        configurable: true,
        enumerable: desc.enumerable,
        get() {
          return linear.has(this) ? linear.get(this) : uncurve(desc.get.call(this));
        },
        set(v) {
          const x = Math.min(1, Math.max(0, Number(v)));
          if (!Number.isFinite(x)) return;
          linear.set(this, x);
          desc.set.call(this, curve(x));
        },
      });
    }

    const activePlayer = (el) => {
      const p = el?.closest?.('#movie_player, #shorts-player') ?? document.querySelector('#movie_player, #shorts-player');
      return p && typeof p.getVolume === 'function' && typeof p.setVolume === 'function' ? p : null;
    };
    const saveVolume = (vol, muted) => {
      try {
        const now = Date.now();
        const data = JSON.stringify({ volume: vol, muted: !!muted });
        localStorage.setItem('yt-player-volume', JSON.stringify({ data, expiration: now + 2592000000, creation: now }));
        sessionStorage.setItem('yt-player-volume', JSON.stringify({ data, creation: now }));
      } catch {}
    };

    // Floating percentage badge above the volume slider, mounted inside the player so it works in fullscreen too.
    const tipSheet = new CSSStyleSheet();
    tipSheet.replaceSync(`
      .ytr-vol-tip {
        position: absolute; z-index: 90; pointer-events: none; opacity: 0;
        transform: translate(-50%, 0); padding: 3px 8px; border-radius: 6px;
        background: rgba(15, 15, 15, 0.92); color: #fff; border: 1px solid rgba(255, 255, 255, 0.24);
        font: 600 12px/1.2 Roboto, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums;
        white-space: nowrap; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
      }
      .ytr-vol-tip[data-show] { opacity: 1; }
      @media (prefers-reduced-motion: no-preference) {
        .ytr-vol-tip { transition: opacity .12s ease; }
      }
    `);
    document.adoptedStyleSheets.push(tipSheet);

    let tip, tipTimer, hoverVol = false;
    const ensureTip = (p) => {
      if (!p) return null;
      if (!tip) {
        tip = document.createElement('div');
        tip.className = 'ytr-vol-tip';
        tip.setAttribute('aria-hidden', 'true');
      }
      if (tip.parentElement !== p) p.append(tip);
      return tip;
    };
    const showTip = (p, keepOpen = false) => {
      const t = ensureTip(p);
      if (!t) return;
      const muted = p.isMuted?.() ?? p.querySelector('video')?.muted;
      const pct = Math.round(p.getVolume?.() ?? (p.querySelector('video')?.volume ?? 1) * 100);
      t.textContent = muted || pct === 0 ? '0% · Muted' : `${pct}%`;
      const anchor = p.querySelector('.ytp-volume-panel, .ytp-volume-area, .ytp-mute-button, #volume-slider');
      const pr = p.getBoundingClientRect();
      const ar = anchor?.getBoundingClientRect();
      if (ar && ar.width > 0 && pr.width > 0) {
        t.style.left = `${Math.round(ar.left - pr.left + ar.width / 2)}px`;
        t.style.top = `${Math.max(8, Math.round(ar.top - pr.top - 28))}px`;
      } else {
        t.style.left = '80px';
        t.style.top = '16px';
      }
      t.setAttribute('data-show', '');
      clearTimeout(tipTimer);
      if (!keepOpen && !hoverVol) {
        tipTimer = setTimeout(() => tip?.removeAttribute('data-show'), 1200);
      }
    };

    const stepVolume = (p, delta) => {
      const cur = Math.round(p.getVolume());
      const next = Math.min(100, Math.max(0, cur + delta));
      if (delta > 0 && p.isMuted?.()) p.unMute?.();
      p.setVolume(next);
      saveVolume(next, next === 0 && p.isMuted?.());
      showTip(p);
    };
    const onVolumeSlider = (el) => !!el?.closest?.('.ytp-volume-panel, .ytp-volume-area, #volume-slider');
    const inMenuOrInput = (el) => !!el?.closest?.('input, textarea, [contenteditable], .ytp-settings-menu, .ytp-panel-menu');

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const slider = onVolumeSlider(e.target);
      const inPlayer = !!e.target?.closest?.('#movie_player, #shorts-player');
      if (!slider && (!inPlayer || inMenuOrInput(e.target))) return;
      let delta = 0;
      if (e.key === 'ArrowUp' || (slider && e.key === 'ArrowRight')) delta = 1;
      else if (e.key === 'ArrowDown' || (slider && e.key === 'ArrowLeft')) delta = -1;
      if (!delta) return;
      const p = activePlayer(e.target);
      if (!p || (p.id === 'shorts-player' && !slider)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      stepVolume(p, delta);
    }, true);

    document.addEventListener('wheel', (e) => {
      if (!onVolumeSlider(e.target) || !e.deltaY) return;
      const p = activePlayer(e.target);
      if (!p) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      stepVolume(p, e.deltaY < 0 ? 1 : -1);
    }, { capture: true, passive: false });

    const seenVideo = new WeakSet();
    document.addEventListener('volumechange', (e) => {
      if (e.target?.tagName !== 'VIDEO') return;
      if (!seenVideo.has(e.target)) {
        seenVideo.add(e.target);
        if (!hoverVol) return;
      }
      const p = activePlayer(e.target);
      if (p) showTip(p, hoverVol);
    }, true);

    document.addEventListener('pointerover', (e) => {
      if (!onVolumeSlider(e.target)) return;
      hoverVol = true;
      const p = activePlayer(e.target);
      if (p) showTip(p, true);
    }, true);
    document.addEventListener('pointerout', (e) => {
      if (!hoverVol || !onVolumeSlider(e.target) || onVolumeSlider(e.relatedTarget)) return;
      hoverVol = false;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => !hoverVol && tip?.removeAttribute('data-show'), 350);
    }, true);
    document.addEventListener('focusin', (e) => {
      if (!onVolumeSlider(e.target)) return;
      const p = activePlayer(e.target);
      if (p) showTip(p, true);
    }, true);
    document.addEventListener('focusout', (e) => {
      if (!onVolumeSlider(e.target) || onVolumeSlider(e.relatedTarget)) return;
      if (!hoverVol) tip?.removeAttribute('data-show');
    }, true);
  }

  // Ryzen 5000 integrated graphics has no AV1 decoder, so AV1 would be decoded on the CPU.
  // Reporting it as unsupported makes YouTube send VP9 or H.264, which the GPU decodes.
  const av1 = (type) => /av01|av1/i.test(String(type));

  const isTypeSupported = MediaSource.isTypeSupported.bind(MediaSource);
  MediaSource.isTypeSupported = (type) => !av1(type) && isTypeSupported(type);

  const canPlayType = HTMLMediaElement.prototype.canPlayType;
  HTMLMediaElement.prototype.canPlayType = function (type) {
    return av1(type) ? '' : canPlayType.call(this, type);
  };

  if (navigator.mediaCapabilities) {
    const decodingInfo = navigator.mediaCapabilities.decodingInfo.bind(navigator.mediaCapabilities);
    navigator.mediaCapabilities.decodingInfo = (config) =>
      av1(config?.video?.contentType)
        ? Promise.resolve({ supported: false, smooth: false, powerEfficient: false })
        : decodingInfo(config);
  }

  // Reports what plays for the Discord status. Only player events trigger it, nothing polls.
  let timer;
  const player = () => document.querySelector('#movie_player video');
  const post = (playing) => window.ipc.postMessage(JSON.stringify({ playing }));
  // YouTube Music has a subscriber flag, YouTube only changes its logo. Null when the page does not say.
  const account = () => {
    const signedIn = window.ytcfg?.get('LOGGED_IN');
    if (signedIn === false) return 'Guest';
    const logo = document.querySelector('ytd-topbar-logo-renderer')?.data ?? window.ytInitialData?.topbar?.desktopTopbarRenderer?.logo?.topbarLogoRenderer;
    const premium = window.ytcfg?.get('IS_SUBSCRIBER') ?? (logo && logo.iconImage?.iconType === 'YOUTUBE_PREMIUM_LOGO');
    return signedIn && premium != null ? (premium ? 'Premium' : 'Free') : null;
  };
  const report = () => {
    const video = player();
    const meta = navigator.mediaSession?.metadata;
    if (!video || video.paused || video.ended || !meta?.title) return post(null);
    // Still loading: the playing event follows.
    if (Number.isNaN(video.duration)) return;
    // Joined tracks can share one video element, whose own clock then runs on. The player's clock restarts.
    const controls = document.getElementById('movie_player');
    const at = controls.getCurrentTime?.() ?? video.currentTime;
    const length = Number.isFinite(video.duration) ? (controls.getDuration?.() ?? video.duration) : Infinity;
    const start = Date.now() - (at / video.playbackRate) * 1000;
    const end = start + (length / video.playbackRate) * 1000;
    post({
      music: location.hostname === 'music.youtube.com',
      account: account(),
      title: meta.title,
      artist: meta.artist,
      art: meta.artwork?.at(-1)?.src,
      start: Math.round(start),
      end: Number.isFinite(end) ? Math.round(end) : null,
    });
  };
  // The title arrives shortly after playback starts, and a track change fires several events.
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(report, 1500);
  };
  const onEvent = (e) => e.target === player() && later();
  for (const type of ['playing', 'pause', 'seeked', 'ratechange', 'emptied']) document.addEventListener(type, onEvent, true);
  // Joined tracks fire no player event, but the page always sets a new title.
  const metadata = Object.getOwnPropertyDescriptor(MediaSession.prototype, 'metadata');
  Object.defineProperty(MediaSession.prototype, 'metadata', {
    ...metadata,
    set(value) {
      metadata.set.call(this, value);
      later();
    },
  });
  window.addEventListener('pagehide', () => post(null));
  window.__ytrReport = report;

  // Save current track and position so the next launch picks up where playback left off.
  let lastSavedUrl = '', lastSavedPos = -1, resumeTimer;
  const savePlayback = (force = false) => {
    const u = new URL(location.href);
    if (u.pathname !== '/watch' && !u.pathname.startsWith('/shorts/')) return;
    const video = player();
    const controls = document.getElementById('movie_player');
    const dur = video && Number.isFinite(video.duration) ? (controls?.getDuration?.() ?? video.duration) : 0;
    let pos = Math.floor(controls?.getCurrentTime?.() ?? video?.currentTime ?? 0);
    if (!Number.isFinite(pos) || pos < 0 || (dur > 0 && dur - pos < 5)) pos = 0;
    const url = u.origin + u.pathname + u.search;
    if (!force && url === lastSavedUrl && Math.abs(pos - lastSavedPos) < 5) return;
    lastSavedUrl = url;
    lastSavedPos = pos;
    window.ipc.postMessage(JSON.stringify({ resume: { url, pos } }));
  };
  const syncResumeTimer = () => {
    clearInterval(resumeTimer);
    const v = player();
    if (v && !v.paused && !v.ended) {
      window._lact = Date.now();
      resumeTimer = setInterval(() => {
        window._lact = Date.now();
        savePlayback(false);
      }, 10000);
    }
  };
  for (const type of ['playing', 'pause', 'seeked']) {
    document.addEventListener(type, (e) => {
      if (e.target !== player()) return;
      savePlayback(true);
      syncResumeTimer();
    }, true);
  }
  window.addEventListener('pagehide', () => savePlayback(true));
  window.addEventListener('beforeunload', () => savePlayback(true));

  // YouTube Music sometimes ignores &t= on initial load; seek once if the launch URL carries a timestamp.
  const initParams = new URLSearchParams(location.search);
  const initVideo = initParams.get('v');
  const initTarget = Number.parseInt(initParams.get('t') || '', 10);
  if (location.hostname === 'music.youtube.com' && initVideo && initTarget >= 5) {
    let sought = false;
    const trySeek = (e) => {
      if (sought || e.target !== player()) return;
      const cur = new URLSearchParams(location.search).get('v');
      if (cur && cur !== initVideo) { sought = true; return; }
      const v = e.target;
      if (!Number.isFinite(v.duration) || v.duration <= initTarget) return;
      sought = true;
      if (Math.abs(v.currentTime - initTarget) > 3) {
        const controls = document.getElementById('movie_player');
        if (controls?.seekTo) controls.seekTo(initTarget, true);
        else v.currentTime = initTarget;
      }
    };
    for (const type of ['loadedmetadata', 'canplay', 'playing']) {
      document.addEventListener(type, trySeek, true);
    }
  }
  // Auto-dismiss "Are you still watching?" prompts on both YouTube and YouTube Music.
  // Only single-button idle prompts are clicked, never confirmation dialogs with a Cancel button.
  const dismissStillWatching = () => {
    const ytm = document.querySelector('ytmusic-you-there-renderer');
    if (ytm && ytm.offsetParent !== null) {
      const btn = ytm.querySelector('yt-button-renderer button, #confirm-button button, button');
      if (btn) {
        btn.click();
        return;
      }
    }
    const dlg = document.querySelector('ytd-popup-container tp-yt-paper-dialog:not([aria-hidden="true"]) yt-confirm-dialog-renderer');
    if (dlg && dlg.offsetParent !== null) {
      const cancel = dlg.querySelector('#cancel-button');
      const hasCancel = cancel && !cancel.hidden && cancel.offsetParent !== null && cancel.textContent.trim().length > 0;
      const confirm = dlg.querySelector('#confirm-button button, #confirm-button');
      if (!hasCancel && confirm) {
        confirm.click();
      }
    }
  };
  const watchPopups = () => {
    const popup = document.querySelector('ytmusic-popup-container, ytd-popup-container');
    if (!popup) return false;
    new MutationObserver(dismissStillWatching).observe(popup, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'style'] });
    dismissStillWatching();
    return true;
  };
  addEventListener('DOMContentLoaded', () => {
    if (watchPopups()) return;
    const o = new MutationObserver(() => watchPopups() && o.disconnect());
    o.observe(document.documentElement, { childList: true, subtree: true });
  });

  // SponsorBlock skip client (off by default). Rust fetches segments by 4-char SHA-256 hash prefix.
  const sbSheet = new CSSStyleSheet();
  sbSheet.replaceSync(`
    .ytr-sb-toast {
      position: absolute; right: 16px; bottom: 68px; z-index: 90; display: inline-flex; align-items: center; gap: 10px;
      padding: 8px 12px; border-radius: 10px; background: rgba(15, 15, 15, 0.94); color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.24); font: 500 13px/1.2 Roboto, "Segoe UI", sans-serif;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
    }
    .ytr-sb-toast button {
      cursor: pointer; padding: 4px 10px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.35);
      background: #fff; color: #0f0f0f; font: 600 12px Roboto, "Segoe UI", sans-serif;
    }
    .ytr-sb-toast button:focus-visible { outline: 2px solid #3ea6ff; outline-offset: 2px; }
  `);
  document.adoptedStyleSheets.push(sbSheet);

  let sbEnabled = false, sbVideo = '', sbSegments = [], sbSkipped = new Set(), sbToast, sbToastTimer;
  const currentVideoId = () => new URLSearchParams(location.search).get('v') || '';
  const requestSponsor = () => {
    if (!sbEnabled) return;
    const id = currentVideoId();
    if (!id || id === sbVideo) return;
    sbVideo = id;
    sbSegments = [];
    sbSkipped = new Set();
    window.ipc.postMessage(JSON.stringify({ sponsor: id }));
  };
  const showSponsorToast = (startSec) => {
    const p = document.getElementById('movie_player');
    if (!p) return;
    sbToast?.remove();
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.textContent = 'Undo';
    undo.onclick = () => {
      const c = document.getElementById('movie_player');
      const v = player();
      if (c?.seekTo) c.seekTo(startSec, true);
      else if (v) v.currentTime = startSec;
      sbToast?.remove();
    };
    const msg = document.createElement('span');
    msg.textContent = 'Skipped sponsor';
    sbToast = document.createElement('div');
    sbToast.className = 'ytr-sb-toast';
    sbToast.setAttribute('role', 'status');
    sbToast.append(msg, undo);
    p.append(sbToast);
    clearTimeout(sbToastTimer);
    sbToastTimer = setTimeout(() => sbToast?.remove(), 4500);
  };
  window.__ytrSponsor = (id, segments) => {
    if (id !== currentVideoId()) return;
    sbVideo = id;
    sbSegments = Array.isArray(segments) ? segments : [];
    sbSkipped = new Set();
  };
  document.addEventListener('timeupdate', (e) => {
    if (!sbEnabled || !sbSegments.length || e.target !== player()) return;
    const id = currentVideoId();
    if (id !== sbVideo) { requestSponsor(); return; }
    const v = e.target;
    const t = v.currentTime;
    for (let i = 0; i < sbSegments.length; i++) {
      if (sbSkipped.has(i)) continue;
      const [start, end] = sbSegments[i];
      if (t >= start && t < end - 0.5) {
        sbSkipped.add(i);
        const c = document.getElementById('movie_player');
        if (c?.seekTo) c.seekTo(end, true);
        else v.currentTime = end;
        showSponsorToast(start);
        break;
      }
    }
  }, true);
  for (const type of ['playing', 'loadedmetadata']) {
    document.addEventListener(type, (e) => e.target === player() && requestSponsor(), true);
  }
  window.addEventListener('yt-navigate-finish', requestSponsor);

  const pageSettingsListeners = [];
  window.__ytrOnPageSettings = (fn) => pageSettingsListeners.push(fn);
  window.__ytrPageSettings = (s) => {
    sbEnabled = !!s?.sponsorBlock;
    if (sbEnabled) requestSponsor();
    else { sbVideo = ''; sbSegments = []; sbToast?.remove(); }
    for (const fn of pageSettingsListeners) fn(s);
  };
})();
