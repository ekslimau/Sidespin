// Seasonal backgrounds for YouTube and YouTube Music (which only has a dark theme): one still SVG + gradient layer behind the page,
// costing nothing once drawn and keeping text over the corners readable in both light and dark modes.
(() => {
  if (!window.__ytrLooks) return;
  const music = location.hostname === 'music.youtube.com';

  const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
  const mirror = (w, body) => `<g transform="matrix(-1 0 0 1 ${w} 0)">${body}</g>`;

  // Christmas decorations (fir twigs, baubles, snow hills, side string lights).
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
  const lights = '<path d="M5 0Q1 20 5 40T5 80T5 120T5 160" fill="none" stroke="#3f6b57" stroke-width="1.5"/>'
    + ['#e5485d', '#e9f1f5', '#3fae74', '#5aa9e0'].map((c, i) => `<circle cx="9" cy="${20 + i * 40}" r="7" fill="${c}" opacity=".25"/><ellipse cx="9" cy="${20 + i * 40}" rx="3.5" ry="5" fill="${c}"/>`).join('');

  // Spring: cherry blossom boughs and drifting petals.
  const blossom = (c, x, y, r) => {
    let petals = '';
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 * Math.PI) / 180;
      petals += `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${(r * 0.72).toFixed(1)}" fill="${c.petal}"/>`;
    }
    return petals + `<circle cx="${x}" cy="${y}" r="${(r * 0.4).toFixed(1)}" fill="${c.center}"/>`;
  };
  const springTop = (c) => `<path d="M-4 18Q74 44 188 18M42 30Q92 78 134 114" fill="none" stroke="${c.branch}" stroke-width="4" stroke-linecap="round"/>`
    + blossom(c, 42, 34, 9) + blossom(c, 98, 36, 11) + blossom(c, 154, 24, 8) + blossom(c, 118, 92, 10) + blossom(c, 74, 72, 7);
  const springBottom = (c) => `<path d="M-4 112Q78 88 156 116T264 138H-4z" fill="${c.hill}"/>`
    + [[44, 72, 18], [96, 86, -24], [148, 62, 35], [192, 98, -12]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="4" transform="rotate(${a} ${x} ${y})" fill="${c.petal}" opacity=".75"/>`).join('');

  // Summer: sunlit fronds and layered ocean waves.
  const summerTop = (c) => `<path d="M-6 8Q78 12 184 58M-6 26Q64 56 128 118M-6 44Q44 92 74 156" fill="none" stroke="${c.leaf}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<path d="M28 16Q94 4 146 34Q88 46 28 16zM18 46Q76 48 118 96Q62 94 18 46zM8 78Q48 96 68 148Q28 132 8 78z" fill="${c.leaf}" opacity=".7"/>`
    + `<circle cx="198" cy="24" r="18" fill="${c.sun}" opacity=".55"/>`;
  const summerBottom = (c) => `<path d="M-4 94Q62 72 132 96T264 102V144H-4z" fill="${c.wave1}"/>`
    + `<path d="M-4 114Q74 96 146 118T264 124V144H-4z" fill="${c.wave2}"/>`;

  // Autumn: warm maple & oak foliage along top and bottom edges.
  const leaf = (x, y, s, a, fill) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 -14L4 -4L14 -6L7 2L11 11L0 7L-11 11L-7 2L-14 -6L-4 -4z" fill="${fill}"/>`;
  const autumnTop = (c) => `<path d="M-4 14Q86 42 186 24M36 28Q74 78 116 116" fill="none" stroke="${c.branch}" stroke-width="3.5" stroke-linecap="round"/>`
    + leaf(46, 36, 1.0, -18, c.leaf1) + leaf(108, 34, 1.15, 22, c.leaf2) + leaf(162, 26, 0.85, 40, c.leaf3)
    + leaf(84, 78, 0.95, -30, c.leaf3) + leaf(120, 108, 0.85, 14, c.leaf1);
  const autumnBottom = (c) => `<path d="M-4 108Q72 90 154 114T264 142H-4z" fill="${c.hill}"/>`
    + leaf(48, 92, 0.85, 24, c.leaf1) + leaf(112, 102, 0.75, -20, c.leaf2) + leaf(174, 114, 0.7, 38, c.leaf3);

  // Winter: crystalline snowflakes and frosted pines.
  const flake = (x, y, r, stroke) => {
    let p = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * 60 * Math.PI) / 180;
      p += `M${x} ${y}l${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    }
    return `<path d="${p}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  };
  const winterTop = (c) => flake(46, 46, 18, c.ice) + flake(114, 34, 12, c.rim) + flake(84, 98, 14, c.ice) + flake(164, 62, 10, c.rim);
  const winterBottom = (c) => snow(c);

  // Halloween: bare branch, crescent moon, bats and lantern glow.
  const bat = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-16 0Q-9 -9 -3 -2L0 -6L3 -2Q9 -9 16 0Q9 2 6 6Q3 2 0 5Q-3 2 -6 6Q-9 2 -16 0z" fill="${fill}"/>`;
  const halloweenTop = (c) => `<path d="M-4 28Q76 48 164 26M56 38Q88 76 118 118M112 36Q136 58 158 54" fill="none" stroke="${c.branch}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<path d="M188 26a18 18 0 1 0 16 26a14 14 0 1 1-16-26z" fill="${c.moon}"/>`
    + bat(84, 24, 0.9, c.bat) + bat(134, 78, 0.75, c.bat) + bat(42, 86, 0.7, c.bat);
  const halloweenBottom = (c) => `<path d="M-4 108Q66 94 146 116T264 142H-4z" fill="${c.hill}"/>`
    + `<ellipse cx="64" cy="108" rx="18" ry="13" fill="${c.pumpkin}"/><path d="M64 95q2-6 6-7" stroke="${c.branch}" stroke-width="2.5" fill="none"/>`;

  // New Year: crisp indigo-cyan-coral fireworks & ribbon streamers (avoiding casino black-gold).
  const burst = (x, y, r, stroke) => {
    let p = '';
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 * Math.PI) / 180;
      p += `M${(x + Math.cos(a) * r * 0.3).toFixed(1)} ${(y + Math.sin(a) * r * 0.3).toFixed(1)}L${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
    }
    return `<path d="${p}" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
  };
  const newYearTop = (c) => burst(58, 56, 28, c.spark1) + burst(132, 38, 20, c.spark2) + burst(104, 108, 16, c.spark3)
    + `<circle cx="172" cy="72" r="4" fill="${c.spark1}"/><circle cx="34" cy="112" r="3.5" fill="${c.spark2}"/>`;
  const newYearBottom = (c) => `<path d="M-4 116Q76 92 152 118T264 140H-4z" fill="${c.hill}"/>`
    + `<path d="M24 92Q48 76 70 96M118 104Q140 88 164 106" fill="none" stroke="${c.spark1}" stroke-width="2.5" stroke-linecap="round"/>`;

  const THEMES = {
    christmas: {
      light: { base: '#f4f8f8', top: '#dcebe8', glow: '#f6d9de', fir: '#bfe0d1', stem: '#d5d0c8', red: '#f8d2d7', blue: '#cfe2f3', snow: '#fff', rim: '#b9cdd7' },
      dark: { base: '#0d1114', top: '#15302b', glow: '#3a1620', fir: '#1d4636', stem: '#33413a', red: '#7f2233', blue: '#1f4260', snow: '#2f4149', rim: '#9fb4be' },
      layers: (c) => [
        `${svg(16, 160, lights)} 0 56px repeat-y`, `${svg(16, 160, mirror(16, lights))} 100% 56px repeat-y`,
        `${svg(260, 210, fir(c))} 0 56px no-repeat`, `${svg(260, 210, mirror(260, fir(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, snow(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, snow(c)))} 100% 100% no-repeat`,
      ],
    },
    spring: {
      light: { base: '#fdf6f8', top: '#f5dfe6', glow: '#e0f0e6', branch: '#ccb2b8', petal: '#f3b7c8', center: '#f7d89c', hill: '#e5efe7' },
      dark: { base: '#120f14', top: '#2b1b26', glow: '#1a2f27', branch: '#4d3640', petal: '#87425b', center: '#b88d56', hill: '#1c2a24' },
      layers: (c) => [
        `${svg(240, 160, springTop(c))} 0 56px no-repeat`, `${svg(240, 160, mirror(240, springTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, springBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, springBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    summer: {
      light: { base: '#f4fafb', top: '#d8eef4', glow: '#fce6d2', leaf: '#a9d8c9', sun: '#f7cd8c', wave1: '#cce7ef', wave2: '#b6dce8' },
      dark: { base: '#0c1317', top: '#13313d', glow: '#362319', leaf: '#1c4d43', sun: '#734e24', wave1: '#153442', wave2: '#1b4354' },
      layers: (c) => [
        `${svg(240, 170, summerTop(c))} 0 56px no-repeat`, `${svg(240, 170, mirror(240, summerTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, summerBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, summerBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    autumn: {
      light: { base: '#faf6f1', top: '#f0e0d0', glow: '#e8e4d4', branch: '#cbb5a3', leaf1: '#e6a88a', leaf2: '#e9c48d', leaf3: '#c8d6b8', hill: '#eee2d4' },
      dark: { base: '#13100e', top: '#2f1e16', glow: '#26291c', branch: '#4c382c', leaf1: '#7d3a24', leaf2: '#7a5424', leaf3: '#3c5234', hill: '#241a14' },
      layers: (c) => [
        `${svg(230, 150, autumnTop(c))} 0 56px no-repeat`, `${svg(230, 150, mirror(230, autumnTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, autumnBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, autumnBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    winter: {
      light: { base: '#f3f7fb', top: '#dbe8f5', glow: '#e4e8f8', fir: '#b9cfe2', snow: '#fff', rim: '#b4cadf', ice: '#9ec0df' },
      dark: { base: '#0c1118', top: '#16273b', glow: '#1f203c', fir: '#223a54', snow: '#253647', rim: '#7092b3', ice: '#4a77a3' },
      layers: (c) => [
        `${svg(220, 140, winterTop(c))} 0 56px no-repeat`, `${svg(220, 140, mirror(220, winterTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, winterBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, winterBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    halloween: {
      light: { base: '#f7f3fa', top: '#e4daf0', glow: '#f8dfd0', branch: '#baa9cc', moon: '#f2ca94', bat: '#9f8ab8', hill: '#e7def0', pumpkin: '#eba77c' },
      dark: { base: '#110d17', top: '#261838', glow: '#3b2116', branch: '#47365c', moon: '#8f6939', bat: '#543d70', hill: '#201530', pumpkin: '#824321' },
      layers: (c) => [
        `${svg(230, 140, halloweenTop(c))} 0 56px no-repeat`, `${svg(230, 140, mirror(230, halloweenTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, halloweenBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, halloweenBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    newyear: {
      light: { base: '#f4f6fb', top: '#dce4f7', glow: '#f6dce8', spark1: '#8aa8eb', spark2: '#88cfcb', spark3: '#eb9bb5', hill: '#e3e8f6' },
      dark: { base: '#0d1018', top: '#182442', glow: '#361a2c', spark1: '#4266b8', spark2: '#2d7a76', spark3: '#943c5e', hill: '#161e33' },
      layers: (c) => [
        `${svg(220, 140, newYearTop(c))} 0 56px no-repeat`, `${svg(220, 140, mirror(220, newYearTop(c)))} 100% 56px no-repeat`,
        `${svg(260, 140, newYearBottom(c))} 0 100% no-repeat`, `${svg(260, 140, mirror(260, newYearBottom(c)))} 100% 100% no-repeat`,
      ],
    },
    off: {
      light: { base: '#f4f8f8', top: '#dcebe8', glow: '#f6d9de' },
      dark: { base: '#0d1114', top: '#15302b', glow: '#3a1620' },
      layers: () => [],
    },
  };

  const detectSeason = () => {
    const now = new Date();
    const m = now.getMonth() + 1, d = now.getDate();
    if (m === 12) return 'christmas';
    if (m === 1 && d <= 7) return 'newyear';
    if ((m === 10 && d >= 15) || (m === 11 && d <= 2)) return 'halloween';
    if ((m === 3 && d >= 20) || m === 4 || m === 5) return 'spring';
    if (m === 6 || m === 7 || m === 8) return 'summer';
    if (m === 9 || m === 10 || m === 11) return 'autumn';
    return 'winter';
  };

  const sheet = new CSSStyleSheet();
  const buildCss = (choice) => {
    const key = choice === 'auto' || !THEMES[choice] ? detectSeason() : choice;
    const theme = THEMES[key];
    const grad = 'radial-gradient(70% 60% at 100% 100%, var(--ytr-glow), transparent), linear-gradient(var(--ytr-top), var(--ytr-base) 75%)';
    const art = (c) => [...theme.layers(c), grad].join(', ');
    // Sansita has the warm, slightly swashed letters of printed gift wrap, which suits the paper cut drawings.
    const font = window.__ytrLookParts.face('Sansita', 700, 'sansita/v12/QldLNTRRphEb_-V7JKWUWX5-ww', 'sansita/v12/QldLNTRRphEb_-V7JKWUWXB-w5Vv');
    if (music) return `${window.__ytrLookParts.base} ${font}
      html {
        --ytr-base: ${theme.dark.base}; --ytr-top: var(--ytr-art-tint, ${theme.dark.top}); --ytr-glow: var(--ytr-art-glow, ${theme.dark.glow});
        --ytr-acc: var(--ytr-art-accent, #f2f5f3); --ytr-accfg: var(--ytr-art-fg, #000); --ytr-frame: ${theme.dark.base}; --ytr-soft: #ffffff24; --ytr-field: #ffffff1a; --ytr-tile: #ffffff14; --ytr-r: 8px; --ytr-btn: 99px; --ytr-disp: Sansita, Roboto, sans-serif;
        --ytmusic-background: transparent; --ytmusic-general-background-a: transparent; --ytmusic-general-background-c: transparent; --ytmusic-player-page-background: transparent;
        --ytmusic-nav-bar: ${theme.dark.base}; --ytmusic-player-bar-background: ${theme.dark.base}; --ytmusic-guide-divider: transparent; background: var(--ytr-base) !important; }
      ytr-controls { --on: var(--ytr-acc); --onfg: var(--ytr-accfg); --accent: var(--ytr-acc); }
      body { background: transparent !important; }
      html:not([data-ytr-bg]) ytmusic-app::before { content: ""; position: fixed; inset: 0 0 0 var(--ytmusic-guide-width); z-index: -1; pointer-events: none; background: ${art(theme.dark)}; }
      ytmusic-browse-response .background-gradient { background: none !important; } .immersive-background.ytmusic-browse-response { display: none !important; }
      ytmusic-player-page { background: ${art(theme.dark)}, var(--ytr-base) !important; }
      .title.ytmusic-carousel-shelf-basic-header-renderer { font: 700 28px/1.25 var(--ytr-disp) !important; }
      .ytr-hero { padding-right: 45%; }
      .ytr-hero h2 { font: 700 clamp(44px, 5.8vw, 86px)/1.02 var(--ytr-disp); padding-bottom: .08em; }
      .ytr-hero .ytr-art { width: min(30%, 280px); aspect-ratio: 1; right: 8%; bottom: 28px; border-radius: 14px; box-shadow: 0 18px 40px #0007; }
      .ytr-hero .ytr-art b, .ytr-hero .ytr-art2, .ytr-now { display: none; }`;
    return `
      ${font}
      ytd-watch-metadata h1 yt-formatted-string, #video-title, #title-text, ytd-comments-header-renderer #count, h1 .ytAttributedStringHost, h3[class*="HeadingReset"], h3[class*="HeadingReset"] * { font-family: Sansita, Roboto, sans-serif !important; font-weight: 700 !important; }
      ytd-watch-metadata h1 yt-formatted-string { font-size: 25px !important; line-height: 1.2 !important; }
      html { --ytr-base: ${theme.light.base}; --ytr-top: var(--ytr-art-light-top, ${theme.light.top}); --ytr-glow: var(--ytr-art-light-glow, ${theme.light.glow}); background: var(--ytr-base) !important; }
      html[dark] { --ytr-base: ${theme.dark.base}; --ytr-top: var(--ytr-art-tint, ${theme.dark.top}); --ytr-glow: var(--ytr-art-glow, ${theme.dark.glow}); }
      ytr-controls { --accent: var(--ytr-art-accent, #d92b3a); }
      body::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; background: ${art(theme.light)}; }
      html[dark] body::before { background: ${art(theme.dark)}; }
      ytd-app { background: transparent !important; }
      #masthead #background.ytd-masthead, #frosted-glass.ytd-app { background: var(--ytr-top) !important; backdrop-filter: none !important; }
      .button-container.ytd-rich-shelf-renderer { border-radius: 18px; }
      #cinematics-container, #cinematics-full-bleed-container { display: none !important; }
      #guide[persistent] #contentContainer, #guide[persistent] #guide-content.ytd-app, ytd-mini-guide-renderer, ytd-mini-guide-entry-renderer { background: transparent !important; }`;
  };

  const applySeason = (choice) => {
    sheet.replaceSync(buildCss(choice || 'auto'));
  };
  applySeason(localStorage.getItem('ytr-season') || 'auto');

  window.__ytrSetSeason = (choice) => {
    localStorage.setItem('ytr-season', choice || 'auto');
    applySeason(choice);
  };
  window.__ytrOnPageSettings?.((s) => {
    if (s?.season) window.__ytrSetSeason(s.season);
  });
  window.__ytrLooks.seasonal = { name: 'Seasonal', sheet };
})();
