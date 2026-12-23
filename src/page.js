// Page tweaks that run before YouTube's own scripts.
(() => {
  if (!location.hostname.endsWith('youtube.com')) return;

  // YouTube Music opens a "Leave site?" dialog when Ctrl+1 is pressed while a song plays.
  if (location.hostname === 'music.youtube.com') {
    window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);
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
})();
