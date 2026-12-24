// The fonts of the looks. Each choice is a pair: one face for titles, one for all the small text around them.
// Only the pair in use is downloaded, from Google Fonts as YouTube's own fonts are.
(() => {
  if (!window.__ytrLooks) return;
  const { face } = window.__ytrLookParts;
  // The small text is never thin: a face that starts at 600 also serves the 400 and 500 the page asks for.
  const FACES = [
    ['Dela Gothic One', 400, 'delagothicone/v19/hESp6XxvMDRA-2eD0lXpDa6QkBA2QkEI', 'delagothicone/v19/hESp6XxvMDRA-2eD0lXpDa6QkBA2TEEIcAk'],
    // A face with one width and weight always uses them, whatever the page asks for.
    ['Archivo Wide', 900, 'archivo/v25/k3k6o8UDI-1M0wlSV9XAw6lQkqWY8Q8EsJaRE-NWIDdgffTTnTRZ9xdp', 'archivo/v25/k3k6o8UDI-1M0wlSV9XAw6lQkqWY8Q8EsJaRE-NWIDdgffTTnTRZ-RdpF0s', 'font-stretch: 125%;'],
    ['Bowlby One', 400, 'bowlbyone/v25/taiPGmVuC4y96PFeqp8sqomI_A'],
    ['Libre Franklin', '600 900', 'librefranklin/v20/jizDREVItHgc8qDIbSTKq4XkRiUf2zc', 'librefranklin/v20/jizDREVItHgc8qDIbSTKq4XkRiUR2zcLig'],
    ['Archivo', '600 900', 'archivo/v25/k3kPo8UDI-1M0wlSV9XAw6lQkqWY8Q82sLydOxI', 'archivo/v25/k3kPo8UDI-1M0wlSV9XAw6lQkqWY8Q82sLyTOxK-vA'],
    ['Bricolage Grotesque', '600 800', 'bricolagegrotesque/v10/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGIInE', 'bricolagegrotesque/v10/3y9K6as8bTXq_nANBjzKo3IeZx8z6up5BeSl9D4dj_x9PpZBMlGGInHEVA'],
    ['Fraunces', 800, 'fraunces/v40/6NUu8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk_WBq8U_9v0c2Wa0K7iN7iQcIfJD58niz0oc7qv8', 'fraunces/v40/6NUu8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk_WBq8U_9v0c2Wa0K7iN7iQcIfJD58niz0oc1qv86Rg'],
    ['Grandstander', 800, 'grandstander/v20/ga6fawtA-GpSsTWrnNHPCSIMZhhKpFjyNZIQD9-5P3_ctw', 'grandstander/v20/ga6fawtA-GpSsTWrnNHPCSIMZhhKpFjyNZIQD9-5P3Hct-FG'],
    ['Mountains of Christmas', 700, 'mountainsofchristmas/v24/3y9z6a4zcCnn5X0FDyrKi2ZRUBIy8uxoUo7eBGqJJPxIOw'],
    ['Young Serif', 400, 'youngserif/v2/3qTpojO2nS2VtkB3KtkQZ1t93kY', 'youngserif/v2/3qTpojO2nS2VtkB3KtkQZ1tz3kYoaQ'],
    // size-adjust: these have small letters, which would look smaller than YouTube's own text.
    ['Alegreya Sans', 700, 'alegreyasans/v28/5aUu9_-1phKLFgshYDvh6Vwt5eFIqEp2iw', 'alegreyasans/v28/5aUu9_-1phKLFgshYDvh6Vwt5eFIqER2i1dC', 'size-adjust: 111%;'],
    ['Alegreya Sans', 800, 'alegreyasans/v28/5aUu9_-1phKLFgshYDvh6Vwt5f1LqEp2iw', 'alegreyasans/v28/5aUu9_-1phKLFgshYDvh6Vwt5f1LqER2i1dC', 'size-adjust: 111%;'],
    ['Nunito', '650 900', 'nunito/v32/XRXV3I6Li01BKofINeaB', 'nunito/v32/XRXV3I6Li01BKofIO-aBXso'],
    ['Overlock', 700, 'overlock/v19/Z9XSDmdMWRiN1_T9Z7xizfmLtrw', 'overlock/v19/Z9XSDmdMWRiN1_T9Z7xizfmFtry79Q', 'size-adjust: 107%;'],
    ['Overlock', 900, 'overlock/v19/Z9XSDmdMWRiN1_T9Z7xaz_mLtrw', 'overlock/v19/Z9XSDmdMWRiN1_T9Z7xaz_mFtry79Q', 'size-adjust: 107%;'],
    ['Rosario', '600 700', 'rosario/v35/xfux0WDhWW_fOEoY2FP9zQ', 'rosario/v35/xfux0WDhWW_fOEoY2F39zT7D', 'size-adjust: 104%;'],
  ];
  // The first of each look is its default. `track` is the letter spacing of the large titles.
  const PAIRS = {
    store: {
      dela: { title: 'Dela Gothic One', text: 'Libre Franklin', track: '-.045em' },
      archivo: { title: 'Archivo Wide', text: 'Archivo', track: '-.04em', name: 'Archivo Expanded' },
      bowlby: { title: 'Bowlby One', text: 'Bricolage Grotesque', track: '0' },
    },
    seasonal: {
      fraunces: { title: 'Fraunces', text: 'Alegreya Sans', track: '-.02em' },
      grandstander: { title: 'Grandstander', text: 'Nunito', track: '-.01em' },
      mountains: { title: 'Mountains of Christmas', text: 'Overlock', track: '0' },
      young: { title: 'Young Serif', text: 'Rosario', track: '-.02em' },
    },
  };
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(FACES.map((f) => face(...f)).join('') + Object.entries(PAIRS).flatMap(([look, pairs]) => Object.entries(pairs)
    .map(([id, { title, text, track }]) => `html[ytr-look="${look}"][ytr-font="${id}"] { --ytr-disp: "${title}", "${text}", "Segoe UI", sans-serif; --ytr-text: "${text}", "Segoe UI", sans-serif; --ytr-track: ${track}; }`)).join(''));
  document.adoptedStyleSheets.push(sheet);

  const stored = (look) => {
    const id = localStorage.getItem(`ytr-font-${look}`);
    return PAIRS[look]?.[id] ? id : Object.keys(PAIRS[look] || {})[0] || '';
  };
  window.__ytrFonts = {
    list: (look) => Object.entries(PAIRS[look] || {}).map(([id, p]) => [id, p.name || p.title]),
    current: stored,
    choose: (look, id) => { localStorage.setItem(`ytr-font-${look}`, id); window.__ytrFonts.apply(look); },
    apply: (look) => document.documentElement?.setAttribute('ytr-font', stored(look)),
  };
})();
