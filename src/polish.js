/* Polish: lift the skeleton when the page is ready, reveal blocks as they scroll in, one-at-a-time FAQ. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Ready: styles in, fonts in, first hero frame decoded (each capped so a slow network never blocks the page).
  const cap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  const css = new Promise(r => { if (root.classList.contains('css-ok') || getComputedStyle(root).getPropertyValue('--rv-ease')) return r(); const l = $('link[rel=stylesheet][href*="/site."]'); l?.addEventListener('load', r, { once: true }); setTimeout(r, 3000); });
  const poster = $('.hero-reel img');
  Promise.all([css, cap(document.fonts?.ready, 1500), cap(poster?.decode?.().catch(() => {}), 1800)]).then(() => requestAnimationFrame(() => root.classList.add('is-ready')));
  setTimeout(() => $('.sk')?.remove(), 6000);
  root.addEventListener('transitionend', e => { if (e.target.matches?.('.sk')) e.target.remove(); });

  // ---- Reveals: groups rise in with a small stagger.
  const groups = ['.ab-l', '.ab-stats', '.wk-head', '.wk-tabs', '.wk-more', '#process .wk-head', '.hw li', '.rc-copy', '.rc-how li', '.tm-head', '.tm-rail', '.fq-l', '.faq-list', '.ct', '.footer-top > *', '.footer-bottom'];
  const els = [...new Set(groups.flatMap(s => $$(s)))];
  els.forEach(el => {
    el.classList.add('rv');
    const sibs = [...el.parentElement.children].filter(c => els.includes(c));
    el.style.setProperty('--rd', `${Math.min(sibs.indexOf(el), 5) * 80}ms`);
  });
  if (quiet() || !('IntersectionObserver' in window)) els.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(el => io.observe(el));
  }

  // ---- FAQ: all closed; opening one closes the others; height animates both ways.
  const list = $('.faq-list');
  if (list) {
    const items = $$('details', list);
    const slide = (d, open) => {
      const body = $('.fq-a', d); if (!body) { d.open = open; return; }
      body.getAnimations().forEach(a => a.cancel());
      if (quiet()) { d.open = open; return; }
      if (open) d.open = true;
      const h = body.scrollHeight;
      const anim = body.animate(open ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }] : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: open ? 420 : 320, easing: 'cubic-bezier(.22,1,.36,1)' });
      if (open) delete d.dataset.closing;
      else { d.dataset.closing = '1'; anim.onfinish = () => { d.open = false; delete d.dataset.closing; }; }
    };
    items.forEach(d => {
      d.open = false;
      $('summary', d).addEventListener('click', e => {
        e.preventDefault();
        const opening = !d.open || d.dataset.closing === '1';
        items.forEach(o => { if (o !== d && o.open && !o.dataset.closing) slide(o, false); });
        slide(d, opening);
      });
    });
  }
})();
