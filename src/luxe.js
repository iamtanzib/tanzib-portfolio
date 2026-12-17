/* Luxe layer: intro curtain, heading reveals, magnetic buttons, play cursor, marquee and header state. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  // Intro curtain: counts up, then lifts while the hero's own entrance plays.
  const curtain = $('.lx-curtain');
  const endIntro = () => { root.classList.remove('lx-intro'); try { sessionStorage.setItem('lx-intro-seen', '1'); } catch {} };
  if (curtain && root.classList.contains('lx-intro') && !quiet()) {
    const count = $('.lx-curtain-count', curtain), start = performance.now(), duration = 1100;
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      count.textContent = String(Math.round((1 - Math.pow(1 - t, 3)) * 100)).padStart(2, '0');
      if (t < 1) return requestAnimationFrame(tick);
      curtain.classList.add('is-lifting');
      endIntro();
      setTimeout(() => curtain.remove(), 1100);
    };
    requestAnimationFrame(tick);
  } else { endIntro(); curtain?.remove(); }

  // Headings: serif accent on the last line, then a word-by-word mask reveal.
  const accent = h => {
    if (h.querySelector('.lx-em, span')) return;
    const brs = $$('br', h), last = brs.at(-1);
    const em = document.createElement('em'); em.className = 'lx-em';
    if (last) { while (last.nextSibling) em.append(last.nextSibling); if (em.textContent.trim()) h.append(em); return; }
    const text = h.textContent.trim(), cut = text.lastIndexOf(' ');
    if (cut < 0) return;
    em.textContent = text.slice(cut + 1); h.textContent = text.slice(0, cut + 1); h.append(em);
  };
  const split = h => {
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(part);
          const w = document.createElement('span'), inner = document.createElement('span');
          w.className = 'lx-w'; w.setAttribute('aria-hidden', 'true'); inner.style.setProperty('--i', i++); inner.textContent = part;
          w.append(inner); frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
    });
    walk(h); h.classList.add('lx-split');
  };
  const inView = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('lx-in'); inView.unobserve(e.target); }
  }), { threshold: .25, rootMargin: '0px 0px -8% 0px' });
  const prepareHeading = h => { accent(h); split(h); inView.observe(h); };
  $$('main h2').forEach(prepareHeading);
  window.addEventListener('tanzib:page', () => { const t = $('#work-title'); if (!t.querySelector('.lx-w')) { t.classList.remove('lx-split', 'lx-in'); prepareHeading(t); } });

  // Section labels get an editorial index: (01), (02)…
  let n = 0;
  $$('main > section').forEach(section => {
    const label = $('.eyebrow', section), h2 = $('h2', section);
    if (label && h2) label.dataset.lxIndex = `(${String(++n).padStart(2, '0')})`;
  });

  // Stagger sibling reveals so grids cascade instead of popping together.
  $$('.reveal').forEach(el => {
    const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.setProperty('--lx-d', `${siblings.indexOf(el) * 90}ms`);
  });

  // Specialties band: duplicate the track once for a seamless loop.
  const track = $('.lx-marquee-track');
  if (track) [...track.children].forEach(item => track.append(item.cloneNode(true)));

  // Footer signature: letters rise in when it reaches the viewport.
  const sig = $('.lx-signature');
  if (sig) {
    const name = $('[data-name]', sig);
    const letters = [...name.textContent].map((ch, i) => `<span class="lx-ch" style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch.replace(/[&<>"]/g, '')}</span>`).join('');
    name.innerHTML = letters;
    $('.brand-dot', sig).classList.add('lx-ch'); $('.brand-dot', sig).style.setProperty('--i', name.textContent.length);
    inView.observe(sig);
  }

  // Header: glass pill after the first scroll, current section underlined.
  const links = new Map($$('.desktop-nav a').map(a => [a.getAttribute('href').slice(1), a]));
  const sections = $$('main > section[id]');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    root.classList.toggle('lx-scrolled', scrollY > 24);
    const current = sections.filter(s => s.offsetParent && s.getBoundingClientRect().top < innerHeight * .45).at(-1);
    links.forEach((link, id) => id === current?.id ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('tanzib:page', onScroll); onScroll();

  if (!finePointer.matches) return;

  // Magnetic buttons: a small pull toward the pointer, released on leave.
  document.addEventListener('pointermove', e => {
    const b = e.target.closest?.('.button, .call-disc');
    if (!b || quiet()) return;
    const r = b.getBoundingClientRect(), k = b.matches('.call-disc') ? 24 : 10;
    b.style.setProperty('--lx-mx', `${((e.clientX - r.left) / r.width - .5) * k}px`);
    b.style.setProperty('--lx-my', `${((e.clientY - r.top) / r.height - .5) * k * .8}px`);
  }, { passive: true });
  document.addEventListener('pointerout', e => {
    const b = e.target.closest?.('.button, .call-disc');
    if (b && !b.contains(e.relatedTarget)) { b.style.removeProperty('--lx-mx'); b.style.removeProperty('--lx-my'); }
  });

  // Play cursor over media; native cursor elsewhere.
  const cursor = document.createElement('div');
  cursor.className = 'lx-cursor'; cursor.setAttribute('aria-hidden', 'true');
  document.body.append(cursor);
  let x = -200, y = -200, cx = x, cy = y, raf = 0;
  const follow = () => {
    cx += (x - cx) * .2; cy += (y - cy) * .2;
    cursor.style.setProperty('--x', `${cx}px`); cursor.style.setProperty('--y', `${cy}px`);
    raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(follow) : 0;
  };
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    const media = !quiet() && e.target.closest?.('.media-slot, .hero-reel');
    if (media) cursor.textContent = media.matches('.hero-reel') ? 'Play reel' : (media.querySelector('.slot-play use')?.getAttribute('href') === '#diagonal' ? 'View' : 'Play');
    if (media && !cursor.classList.contains('is-on')) { cx = x; cy = y; }
    cursor.classList.toggle('is-on', !!media); root.classList.toggle('lx-cursor-active', !!media);
    if (!raf) raf = requestAnimationFrame(follow);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { cursor.classList.remove('is-on'); root.classList.remove('lx-cursor-active'); });

  // Contact aurora follows the pointer.
  const panel = $('.contact-panel');
  panel?.addEventListener('pointermove', e => {
    if (quiet()) return;
    const r = panel.getBoundingClientRect();
    panel.style.setProperty('--lx-gx', `${(e.clientX - r.left) / r.width * 100}%`);
    panel.style.setProperty('--lx-gy', `${(e.clientY - r.top) / r.height * 100}%`);
  }, { passive: true });
})();
