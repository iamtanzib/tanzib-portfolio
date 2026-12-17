/* Studio layer: stat count-ups and the smart header. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;



  // Count-ups: stats and export percentage.
  function countTo(el, to, suffix = '', ms = 1400, decimals = 0) {
    if (quiet()) { el.textContent = to.toFixed(decimals) + suffix; return; }
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - start) / ms);
      el.textContent = (to * (1 - Math.pow(1 - t, 3))).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const counter = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    countTo(e.target, Number(e.target.dataset.count), '', 1600, Number(e.target.dataset.decimals || 0)); counter.unobserve(e.target);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => { if (!quiet()) el.textContent = el.dataset.decimals ? '0.0' : '0'; counter.observe(el); });

  // Header: smart hide, dark tone over dark zones and page progress.
  const header = $('.site-header'), menu = $('#mobile-menu');
  const darkZones = $$('.lx-band, .contact-panel');
  let lastY = scrollY, headTick = false;
  const onHeader = () => {
    headTick = false;
    const y = scrollY, h = header.offsetHeight, open = menu && !menu.hidden;
    if (y > 320 && y - lastY > 8 && !open) root.classList.add('st-compact');
    else if (lastY - y > 8 || y < 320 || open) root.classList.remove('st-compact');
    if (Math.abs(y - lastY) > 8) lastY = y;
    const mid = h / 2;
    const zone = darkZones.find(z => { const r = z.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid && z.offsetParent; });
    root.classList.toggle('st-hdr-dark', !!zone);
    root.classList.toggle('st-hdr-bleed', !!zone?.matches('.lx-band'));
    header.style.setProperty('--hp', (y / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4));
  };
  addEventListener('scroll', () => { if (!headTick) { headTick = true; requestAnimationFrame(onHeader); } }, { passive: true });
  addEventListener('resize', onHeader);
  window.addEventListener('tanzib:page', onHeader);
  onHeader();

})();
