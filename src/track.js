// Anonymous visit stats for the admin's Visitors tab. No cookies, nothing stored on the device, no IP kept.
// One beacon once the page has loaded, then another each time the tab is hidden or closed (same id, the Worker updates the row).
(() => {
  if (navigator.webdriver || /[?&]preview=/.test(location.search) || !navigator.sendBeacon) return;
  const t0 = Date.now(), now = () => Math.round((Date.now() - t0) / 1000);
  const v = { id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + t0, path: location.pathname, ref: document.referrer, q: location.search.slice(0, 300), w: innerWidth, lang: navigator.language, active: 0, scroll: 0, acts: [], errs: [] };
  let shownAt = document.visibilityState === 'visible' ? Date.now() : 0;
  const act = a => { if (v.acts.length < 40 && !v.acts.some(x => x.a === a && a.startsWith('video:'))) v.acts.push({ t: now(), a }); };
  const err = e => { if (v.errs.length < 10) v.errs.push(String(e).slice(0, 300)); };
  const send = () => { try { navigator.sendBeacon('/api/t', JSON.stringify(v)); } catch {} };

  addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - innerHeight; if (h > 0) v.scroll = Math.max(v.scroll, Math.min(100, Math.round(scrollY / h * 100))); }, { passive: true });
  document.addEventListener('click', e => {
    const el = e.target.closest?.('[data-book-call],[data-wa],[data-social],[data-id],a[href]'); if (!el) return;
    if (el.matches('[data-book-call]')) act('book-call');
    else if (el.matches('[data-wa]')) act('whatsapp');
    else if (el.matches('[data-social]')) act('social:' + el.dataset.social);
    else if (el.dataset.id) act('video:' + el.dataset.id);
    else if (/^#\w/.test(el.getAttribute('href'))) act('menu:' + el.getAttribute('href').slice(1));
    else if (el.host && el.host !== location.host) act('link:' + el.host);
  }, true);
  addEventListener('error', e => e.target && e.target !== window && e.target.tagName ? err(`${e.target.tagName.toLowerCase()} failed: ${e.target.currentSrc || e.target.src || e.target.href || ''}`) : err(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`), true);
  addEventListener('unhandledrejection', e => err('Promise: ' + (e.reason?.message || e.reason)));

  try { new PerformanceObserver(l => { const last = l.getEntries().at(-1); if (last) v.lcp = Math.round(last.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
  addEventListener('load', () => setTimeout(() => {
    const n = performance.getEntriesByType?.('navigation')[0];
    if (n) { v.ttfb = Math.round(n.responseStart); v.load = Math.round(n.loadEventEnd || n.domContentLoadedEventEnd); }
    send();
  }, 0));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (shownAt) v.active += Math.round((Date.now() - shownAt) / 1000); shownAt = 0; send(); }
    else shownAt = Date.now();
  });
})();
