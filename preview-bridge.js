/* Parent-page bridge. Only page selection crosses the iframe boundary. */
(() => {
  'use strict';
  const allowed = new Set(Object.keys(Pages.factories));
  const sendReady = () => {
    const target = location.origin === 'null' ? '*' : location.origin;
    window.parent.postMessage({ type: 'dwut:ready', pages: [...allowed].filter(key => key !== 'proxy' || window.SHOW_PROXY) }, target);
  };
  window.DWUTPreview = {
    go(page) {
      const key = String(page || '');
      if (!allowed.has(key)) return false;
      Nav.go(key);
      return Nav.current === key;
    },
    get current() { return Nav.current; },
    get pages() { return [...allowed]; }
  };
  window.addEventListener('message', event => {
    if (event.source !== window.parent || !event.data) return;
    const sameOrigin = event.origin === location.origin || (event.origin === 'null' && location.origin === 'null');
    if (!sameOrigin) return;
    if (event.data.type === 'dwut:ping') sendReady();
    if (event.data.type === 'dwut:nav') window.DWUTPreview.go(event.data.page);
  });
  sendReady();
})();
