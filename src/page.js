// Page tweaks that run before YouTube's own scripts.
(() => {
  if (!location.hostname.endsWith('youtube.com')) return;

  // YouTube Music opens a "Leave site?" dialog when Ctrl+1 is pressed while a song plays.
  if (location.hostname === 'music.youtube.com') {
    window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);
  }

  // Shared volume wrapper: curves www.youtube.com (matching YouTube Music without double-curving it)
  // and scales audio smoothly during play/pause fades without disturbing YouTube's own volume slider.
  const onYouTube = location.hostname === 'www.youtube.com';
  const volDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  const logicalVol = new WeakMap();
  const fadeScale = new WeakMap();
  let internalVol = false;
  let fadeEnabled = true;

  const curve = (x) => (onYouTube ? (Math.pow(16, x) - 1) / 15 : x);
  const uncurve = (y) => (onYouTube ? Math.log(1 + 15 * y) / Math.log(16) : y);
  const getScale = (el) => fadeScale.get(el) ?? 1;
  const applyNativeVol = (el, x) => {
    if (!volDesc?.set) return;
    internalVol = true;
    try {
      volDesc.set.call(el, Math.min(1, Math.max(0, curve(x) * getScale(el))));
    } finally {
      internalVol = false;
    }
  };
  const readLogical = (el) => {
    if (logicalVol.has(el)) return logicalVol.get(el);
    if (!volDesc?.get) return 1;
    const s = getScale(el);
    const raw = s > 0 ? Math.min(1, volDesc.get.call(el) / s) : 1;
    return uncurve(raw);
  };

  if (volDesc?.get && volDesc?.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
      configurable: true,
      enumerable: volDesc.enumerable,
      get() {
        return readLogical(this);
      },
      set(v) {
        const x = Math.min(1, Math.max(0, Number(v)));
        if (!Number.isFinite(x)) return;
        logicalVol.set(this, x);
        applyNativeVol(this, x);
      },
    });
  }

  // Smooth fade-in on play and fade-out on pause (timer runs only during the ~200ms transition).
  const fadeTimers = new WeakMap();
  const fadingOut = new WeakSet();
  const nativePlay = HTMLMediaElement.prototype.play;
  const nativePause = HTMLMediaElement.prototype.pause;
  const stopFade = (el) => {
    const id = fadeTimers.get(el);
    if (id) clearInterval(id);
    fadeTimers.delete(el);
    fadingOut.delete(el);
  };
  const rampFade = (el, target, ms, done) => {
    stopFade(el);
    const startScale = getScale(el);
    const t0 = performance.now();
    const id = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      fadeScale.set(el, startScale + (target - startScale) * p);
      applyNativeVol(el, readLogical(el));
      if (p >= 1) {
        clearInterval(id);
        fadeTimers.delete(el);
        done?.();
      }
    }, 16);
    fadeTimers.set(el, id);
  };
  const isPlayerMedia = (el) => el === document.querySelector('#movie_player video') || el === document.querySelector('#shorts-player video');

  HTMLMediaElement.prototype.play = function (...args) {
    if (!fadeEnabled || !isPlayerMedia(this) || this.muted || !volDesc?.set) {
      stopFade(this);
      fadeScale.set(this, 1);
      applyNativeVol(this, readLogical(this));
      return nativePlay.apply(this, args);
    }
    const wasPaused = this.paused;
    const wasFadingOut = fadingOut.has(this);
    stopFade(this);
    if (wasPaused) {
      fadeScale.set(this, 0);
      applyNativeVol(this, readLogical(this));
    }
    const res = nativePlay.apply(this, args);
    if (wasPaused || wasFadingOut || getScale(this) < 1) {
      rampFade(this, 1, 220);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          stopFade(this);
          fadeScale.set(this, 1);
          applyNativeVol(this, readLogical(this));
        });
      }
    }
    return res;
  };

  HTMLMediaElement.prototype.pause = function (...args) {
    if (!fadeEnabled || !isPlayerMedia(this) || this.paused || this.ended || this.muted || this.readyState < 2 || !volDesc?.set) {
      stopFade(this);
      fadeScale.set(this, 1);
      applyNativeVol(this, readLogical(this));
      return nativePause.apply(this, args);
    }
    if (fadingOut.has(this)) return;
    fadingOut.add(this);
    rampFade(this, 0, 180, () => {
      fadingOut.delete(this);
      nativePause.apply(this, args);
    });
  };
  for (const type of ['ended', 'emptied']) {
    document.addEventListener(type, (e) => {
      if (e.target?.tagName !== 'VIDEO') return;
      stopFade(e.target);
      fadeScale.set(e.target, 1);
      applyNativeVol(e.target, readLogical(e.target));
    }, true);
  }

  // Fine 1% volume steps and floating percentage readout on www.youtube.com.
  if (onYouTube) {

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
      if (internalVol || e.target?.tagName !== 'VIDEO') return;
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

  // Reports what plays for Discord and local listening stats. Only player events trigger it, nothing polls.
  let timer, playSeq = 0, lastTrackSig = '', lastSeenTime = 0;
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
  window.__ytrAccount = account;

  // Audio quality preference: filters only among server-authorized audio formats in player responses
  // and forwards YouTube Music's own quality setting (High requires an active Premium account).
  let audioQuality = localStorage.getItem('ytr-audio-quality') || 'medium';
  const effectiveQuality = () => {
    const acct = account();
    return audioQuality === 'high' && (acct === 'Guest' || acct === 'Free') ? 'medium' : audioQuality;
  };
  const filterAudioFormats = (formats, q) => {
    if (!Array.isArray(formats) || !formats.length) return formats;
    const audio = formats.filter((f) => typeof f?.mimeType === 'string' && f.mimeType.startsWith('audio/'));
    if (audio.length <= 1) return formats;
    const bitrate = (f) => Number(f.bitrate || f.averageBitrate || 0);
    // Group by audioTrack id (multi-language dubs) so alternate tracks are never accidentally dropped.
    const groups = new Map();
    for (const f of audio) {
      const key = f.audioTrack?.id || 'default';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(f);
    }
    const keep = new Set();
    for (const list of groups.values()) {
      const sorted = [...list].sort((a, b) => bitrate(a) - bitrate(b));
      let chosen = [];
      if (q === 'low') {
        chosen = sorted.filter((f) => bitrate(f) > 0 && bitrate(f) <= 75000);
        if (!chosen.length) chosen = [sorted[0]];
      } else if (q === 'high') {
        chosen = sorted.filter((f) => bitrate(f) >= 170000);
        if (!chosen.length) chosen = sorted.slice(-2);
      } else {
        chosen = sorted.filter((f) => bitrate(f) >= 95000 && bitrate(f) <= 170000);
        if (!chosen.length) chosen = sorted.filter((f) => bitrate(f) <= 170000);
        if (!chosen.length) chosen = [sorted[0]];
      }
      for (const f of chosen) keep.add(f);
    }
    if (!keep.size) return formats;
    return formats.filter((f) => !(typeof f?.mimeType === 'string' && f.mimeType.startsWith('audio/')) || keep.has(f));
  };
  const patchPlayerResponse = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    const q = effectiveQuality();
    for (const sd of [obj.streamingData, obj.playerResponse?.streamingData]) {
      if (!sd?.adaptiveFormats) continue;
      sd.adaptiveFormats = filterAudioFormats(sd.adaptiveFormats, q);
    }
    return obj;
  };

  // Intercept both initial HTML player response and API JSON responses before the player picks an audio stream.
  let initialPlayerResp;
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      enumerable: true,
      get() { return initialPlayerResp; },
      set(val) { initialPlayerResp = patchPlayerResponse(val); },
    });
  } catch {}
  const origJsonParse = JSON.parse;
  JSON.parse = function (...args) {
    const data = origJsonParse.apply(this, args);
    if (data && typeof data === 'object' && (data.streamingData?.adaptiveFormats || data.playerResponse?.streamingData?.adaptiveFormats)) {
      patchPlayerResponse(data);
    }
    return data;
  };
  if (typeof Response !== 'undefined' && Response.prototype.json) {
    const origRespJson = Response.prototype.json;
    Response.prototype.json = function (...args) {
      return origRespJson.apply(this, args).then((data) => {
        if (data && typeof data === 'object' && (data.streamingData?.adaptiveFormats || data.playerResponse?.streamingData?.adaptiveFormats)) {
          patchPlayerResponse(data);
        }
        return data;
      });
    };
  }
  const applyYtmQualitySetting = () => {
    const c = document.getElementById('movie_player');
    if (typeof c?.setUserAudioQualitySetting !== 'function') return;
    const q = effectiveQuality();
    const level = q === 'low' ? 1 : q === 'high' ? 3 : 2;
    try { c.setUserAudioQualitySetting(level); } catch {}
  };
  document.addEventListener('loadedmetadata', (e) => e.target === player() && applyYtmQualitySetting(), true);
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
    const sig = `${location.hostname === 'music.youtube.com'}|${meta.title}|${meta.artist || ''}`;
    if (sig !== lastTrackSig) {
      lastTrackSig = sig;
      playSeq += 1;
    }
    post({
      music: location.hostname === 'music.youtube.com',
      account: account(),
      title: meta.title,
      artist: meta.artist,
      art: meta.artwork?.at(-1)?.src,
      start: Math.round(start),
      end: Number.isFinite(end) ? Math.round(end) : null,
      playId: playSeq,
    });
  };
  // Detect looped/replayed tracks so repeat-one counts each full replay cleanly.
  document.addEventListener('ended', (e) => {
    if (e.target !== player()) return;
    lastTrackSig = '';
    lastSeenTime = 0;
    post(null);
  }, true);
  document.addEventListener('timeupdate', (e) => {
    if (e.target !== player()) return;
    const t = e.target.currentTime;
    if (lastSeenTime > 20 && t < 3 && !e.target.paused) {
      playSeq += 1;
      later();
    }
    lastSeenTime = t;
  }, true);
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
      setTimeout(() => typeof triggerCover === 'function' && triggerCover(), 0);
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

  // Dynamic palette extracted from the current cover art (runs once per track change on a 16x16 canvas).
  let dynamicColorEnabled = true, lastArtUrl = '', artCanvas, artCtx;
  const ART_VARS = ['--ytr-art-accent', '--ytr-art-fg', '--ytr-art-tint', '--ytr-art-glow', '--ytr-art-light-top', '--ytr-art-light-glow'];
  const clearArtColors = () => {
    lastArtUrl = '';
    const s = document.documentElement.style;
    for (const v of ART_VARS) s.removeProperty(v);
  };
  const rgbToHsl = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0, l = (max + min) / 2;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
      h *= 60;
    }
    return [h, s, l];
  };
  const hslToRgb = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  };
  const luminance = (r, g, b) => {
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const applyArtHue = (h, s) => {
    const sat = Math.min(0.82, Math.max(0.45, s));
    let l = 0.58;
    const darkBgLum = luminance(18, 18, 18);
    let rgb = hslToRgb(h, sat, l);
    while (contrast(luminance(...rgb), darkBgLum) < 5.0 && l < 0.82) {
      l += 0.03;
      rgb = hslToRgb(h, sat, l);
    }
    const accentLum = luminance(...rgb);
    const fg = contrast(accentLum, luminance(15, 15, 15)) >= contrast(accentLum, 1) ? '#0f0f0f' : '#ffffff';
    const root = document.documentElement.style;
    const H = Math.round(h);
    const S = Math.round(sat * 100);
    root.setProperty('--ytr-art-accent', `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    root.setProperty('--ytr-art-fg', fg);
    root.setProperty('--ytr-art-tint', `hsl(${H}, ${Math.min(58, S)}%, 20%)`);
    root.setProperty('--ytr-art-glow', `hsl(${(H + 28) % 360}, ${Math.min(55, S)}%, 18%)`);
    root.setProperty('--ytr-art-light-top', `hsl(${H}, ${Math.min(42, S)}%, 88%)`);
    root.setProperty('--ytr-art-light-glow', `hsl(${(H + 28) % 360}, ${Math.min(45, S)}%, 90%)`);
  };
  const sampleCover = (url) => {
    if (!dynamicColorEnabled || !url || url === lastArtUrl) return;
    lastArtUrl = url;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!dynamicColorEnabled || url !== lastArtUrl) return;
      try {
        if (!artCanvas) {
          artCanvas = document.createElement('canvas');
          artCanvas.width = 16;
          artCanvas.height = 16;
          artCtx = artCanvas.getContext('2d', { willReadFrequently: true });
        }
        artCtx.drawImage(img, 0, 0, 16, 16);
        const data = artCtx.getImageData(0, 0, 16, 16).data;
        const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSin: 0, hCos: 0, s: 0 }));
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 200) continue;
          const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
          if (l < 0.12 || l > 0.90 || s < 0.18) continue;
          const w = s * (1 - Math.abs(l - 0.5) * 1.3);
          const b = buckets[Math.floor(h / 30) % 12];
          const rad = (h * Math.PI) / 180;
          b.w += w; b.hSin += Math.sin(rad) * w; b.hCos += Math.cos(rad) * w; b.s += s * w;
        }
        const best = buckets.reduce((a, b) => (b.w > a.w ? b : a), buckets[0]);
        if (best.w > 0.1) {
          const hue = ((Math.atan2(best.hSin, best.hCos) * 180) / Math.PI + 360) % 360;
          applyArtHue(hue, best.s / best.w);
        } else {
          clearArtColors();
        }
      } catch {
        // Cross-origin image without CORS header: keep default theme colors cleanly.
      }
    };
    img.src = url;
  };

  // Hook into MediaSession metadata updates so cover art color refreshes on every track change.
  const triggerCover = () => {
    const art = navigator.mediaSession?.metadata?.artwork;
    const src = art?.length ? (art[0]?.src || art.at(-1)?.src) : '';
    if (src) sampleCover(src);
  };
  document.addEventListener('playing', (e) => e.target === player() && triggerCover(), true);

  const pageSettingsListeners = [];
  window.__ytrOnPageSettings = (fn) => pageSettingsListeners.push(fn);
  window.__ytrPageSettings = (s) => {
    sbEnabled = !!s?.sponsorBlock;
    fadeEnabled = s?.smoothFade !== false;
    dynamicColorEnabled = s?.dynamicColor !== false;
    if (!dynamicColorEnabled) clearArtColors();
    else triggerCover();
    if (s?.audioQuality && ['low', 'medium', 'high'].includes(s.audioQuality)) {
      audioQuality = s.audioQuality;
      localStorage.setItem('ytr-audio-quality', audioQuality);
      applyYtmQualitySetting();
    }
    if (!fadeEnabled) {
      const v = player();
      if (v) { stopFade(v); fadeScale.set(v, 1); applyNativeVol(v, readLogical(v)); }
    }
    if (sbEnabled) requestSponsor();
    else { sbVideo = ''; sbSegments = []; sbToast?.remove(); }
    for (const fn of pageSettingsListeners) fn(s);
  };
})();
