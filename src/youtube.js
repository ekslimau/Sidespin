// The background for YouTube: a soft gradient, with Christmas decorations at the edges from 1 December to 1 January.
// It is one still layer behind the page, so it never covers a video or a button and costs nothing once drawn.
(() => {
  if (location.hostname !== 'www.youtube.com') return;

  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
  const mirror = (w, body) => `<g transform="matrix(-1 0 0 1 ${w} 0)">${body}</g>`;

  // Text lies over the corners, so their colours stay close to the page: dark on dark, pale on light.
  const DARK = { fir: '#1d4636', stem: '#33413a', red: '#7f2233', blue: '#1f4260', snow: '#2f4149', rim: '#9fb4be' };
  const LIGHT = { fir: '#bfe0d1', stem: '#d5d0c8', red: '#f8d2d7', blue: '#cfe2f3', snow: '#fff', rim: '#b9cdd7' };

  // One fir twig: a stem with needles on both sides that get shorter towards the tip.
  const twig = (c, angle, length) => {
    let needles = '';
    for (let x = 0; x < length; x += 4) {
      const n = 8 + 20 * (1 - x / length);
      needles += `M${x} 0l${n * 0.8} ${n * 0.6}M${x} 0l${n * 0.8} ${-n * 0.6}`;
    }
    return `<g transform="rotate(${angle})" fill="none" stroke-linecap="round"><path d="${needles}" stroke="${c.fir}" stroke-width="2"/><path d="M0 0H${length}" stroke="${c.stem}" stroke-width="3"/></g>`;
  };
  const bauble = (c, x, y, r) => `<path d="M${x} ${y - r - 14}V${y - r}" stroke="${c.rim}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c.red}"/>`;
  const fir = (c) => twig(c, 6, 210) + twig(c, 62, 170) + twig(c, 34, 190) + bauble(c, 62, 76, 13) + bauble({ ...c, red: c.blue }, 116, 52, 10);
  const tree = (c, x, y, h) => `<path d="M${x} ${y - h}l${h * 0.3} ${h * 0.5}h${-h * 0.12}l${h * 0.2} ${h * 0.5}h${-h * 0.76}l${h * 0.2} ${-h * 0.5}h${-h * 0.12}z" fill="${c.fir}"/>`;
  const snow = (c) => tree(c, 44, 118, 92) + tree(c, 104, 124, 64) + tree(c, 150, 130, 42) + `<path d="M-4 104Q60 96 120 116T264 144H-4z" fill="${c.snow}" stroke="${c.rim}" stroke-width="2"/>`;

  // The string of lights is 16 px wide, the narrowest margin YouTube leaves beside a video.
  const lights = '<path d="M5 0Q1 20 5 40T5 80T5 120T5 160" fill="none" stroke="#3f6b57" stroke-width="1.5"/>'
    + ['#e5485d', '#e9f1f5', '#3fae74', '#5aa9e0'].map((c, i) => `<circle cx="9" cy="${20 + i * 40}" r="7" fill="${c}" opacity=".25"/><ellipse cx="9" cy="${20 + i * 40}" rx="3.5" ry="5" fill="${c}"/>`).join('');

  const now = new Date();
  const festive = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() === 1);
  const art = (c) => (festive ? [
    `${svg(16, 160, lights)} 0 56px repeat-y`, `${svg(16, 160, mirror(16, lights))} 100% 56px repeat-y`,
    `${svg(260, 210, fir(c))} 0 56px no-repeat`, `${svg(260, 210, mirror(260, fir(c)))} 100% 56px no-repeat`,
    `${svg(260, 140, snow(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, snow(c)))} 100% 100% no-repeat`, '',
  ].join(', ') : '') + 'radial-gradient(70% 60% at 100% 100%, var(--ytr-glow), transparent), linear-gradient(var(--ytr-top), var(--ytr-base) 75%)';

  const CSS = `
    html { --ytr-base: #f4f8f8; --ytr-top: var(--ytr-art-light-top, #dcebe8); --ytr-glow: var(--ytr-art-light-glow, #f6d9de); background: var(--ytr-base) !important; }
    html[dark] { --ytr-base: #0d1114; --ytr-top: var(--ytr-art-tint, #15302b); --ytr-glow: var(--ytr-art-glow, #3a1620); }
    ytr-controls { --accent: var(--ytr-art-accent, #d92b3a); }
    body::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; background: ${art(LIGHT)}; }
    html[dark] body::before { background: ${art(DARK)}; }
    ytd-app { background: transparent !important; }
    #masthead #background.ytd-masthead, #frosted-glass.ytd-app { background: var(--ytr-top) !important; backdrop-filter: none !important; }
    /* The box behind "Show more" has the page colour, so it gets the shape of its button. */
    .button-container.ytd-rich-shelf-renderer { border-radius: 18px; }
    /* Ambient mode fades to YouTube's own flat background, which would show as a dark box. */
    #cinematics-container, #cinematics-full-bleed-container { display: none !important; }
    #guide[persistent] #contentContainer, #guide[persistent] #guide-content.ytd-app, ytd-mini-guide-renderer, ytd-mini-guide-entry-renderer { background: transparent !important; }`;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  window.__ytrLook = { label: 'YouTube look', name: 'Festive', sheet };
})();
