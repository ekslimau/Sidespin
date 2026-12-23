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
})();
