// What page.js gives the shared scripts on the desktop.
(() => {
  // The ad scripts report every page as visible. The lyrics need the truth.
  const isHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
  window.__ytrHidden = () => isHidden.call(document);
  const listeners = [];
  window.__ytrOnPageSettings = (fn) => listeners.push(fn);
  window.__ytrPageSettings = (s) => { for (const fn of listeners) fn(s); };
})();
