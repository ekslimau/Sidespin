// What page.js gives the shared scripts on the desktop.
(() => {
  // The ad scripts report every page as visible. The lyrics need the truth.
  const isHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
  window.__ytrHidden = () => isHidden.call(document);
  // The Android WebView has no navigator.mediaSession, where the desktop finds the song.
  window.__ytrSong = () => {
    const d = document.querySelector('#movie_player')?.getVideoData?.();
    return d?.title && { title: d.title, artist: (d.author || '').replace(/ - Topic$|VEVO$/, '') };
  };
  const listeners = [];
  window.__ytrOnPageSettings = (fn) => listeners.push(fn);
  window.__ytrPageSettings = (s) => { for (const fn of listeners) fn(s); };
})();
