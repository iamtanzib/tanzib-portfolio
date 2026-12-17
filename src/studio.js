/* Studio layer: live timecode, editing-software previews, sticky process story and count-ups.
   Animations only run while their block is on screen, so phones stay smooth. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');
  const tc = frames => `${pad(Math.floor(frames / 86400) % 24)}:${pad(Math.floor(frames / 1440) % 60)}:${pad(Math.floor(frames / 24) % 60)}:${pad(frames % 24)}`;

  // Program monitor: real footage when the owner has an uploaded video, sample artwork otherwise.
  const frame = $('.pp-frame');
  const footage = [window.PORTFOLIO?.showreelUrl, ...(window.PORTFOLIO?.projects || []).map(p => p.videoUrl)].find(u => /^https:\/\/.+\.(mp4|webm)(\?|#|$)/i.test(u || ''));
  if (frame && footage) {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' });
    v.setAttribute('aria-hidden', 'true'); frame.append(v);
    new IntersectionObserver((entries) => entries.forEach(e => {
      if (e.isIntersecting && !v.src) v.src = footage;
      if (e.isIntersecting && !quiet()) v.play().catch(() => {}); else v.pause();
    }), { rootMargin: '200px 0px' }).observe(frame);
  } else if (frame) { frame.classList.add('wide'); frame.innerHTML = window.tanzibScene?.('caption') || ''; }
  $$('.rvw-frame').forEach(el => { el.innerHTML = window.tanzibScene?.('editorial') || ''; });
  $$('.pp-edit-frame').forEach(el => { el.innerHTML = window.tanzibScene?.('kinetic') || ''; });
  $$('.reel-video').forEach(el => { el.innerHTML = window.tanzibScene?.('product') || ''; });

  // Waveform bars with a fixed, natural-looking shape.
  $$('.st-wave').forEach(wave => {
    wave.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="--h:${(28 + 62 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .43))).toFixed(0)}%;--d:${(i % 7) * -0.13}s"></i>`).join('');
  });

  // Process: desktop gets one sticky stage that swaps screens as each step reaches the middle.
  const stage = $('.st-stage-screens'), steps = $$('.st-step');
  steps.forEach((step, i) => {
    const screen = $('.st-vig', step)?.cloneNode(true);
    if (!screen || !stage) return;
    screen.classList.add('st-screen'); screen.dataset.step = i;
    stage.append(screen);
  });
  const screens = $$('.st-screen');
  const restart = el => { el.classList.remove('is-live'); void el.offsetWidth; el.classList.add('is-live'); };
  const setStep = i => {
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    screens.forEach((s, k) => { const on = k === i; if (on && !s.classList.contains('is-active')) restart(s); s.classList.toggle('is-active', on); });
    const likes = screens[i]?.querySelector('.reel-likes');
    if (likes) countTo(likes, 12.4, 'K', 2600, 1);
  };
  const stepWatch = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) setStep(steps.indexOf(e.target)); }), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => stepWatch.observe(s));
  if (steps.length) setStep(0);

  // Live blocks: start their loops on screen, stop them off screen.
  const live = new IntersectionObserver(entries => entries.forEach(e => {
    e.target.classList.toggle('is-live', e.isIntersecting);
    if (e.isIntersecting) { const l = $('.reel-likes', e.target); if (l && !e.target.closest('.st-stage')) countTo(l, 12.4, 'K', 2600, 1); }
  }), { threshold: .2 });
  $$('.pp, .st-ui, .sv, .st-step .st-vig, .st-stage, .lx-band, .st-stats').forEach(el => live.observe(el));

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

  // Scroll-linked progress: NLE playhead + timecode, process stage track.
  const nle = $('.pp'), nleTcs = $$('[data-nle-tc]'), process = $('.st-process'), stageTrack = $('.st-stage');
  let ticking = false;
  const progress = el => { const r = el.getBoundingClientRect(), h = innerHeight; return Math.max(0, Math.min(1, (h - r.top) / (h + r.height))); };
  const onScroll = () => {
    ticking = false;
    if (nle) {
      const p = progress(nle), t = Math.max(0, Math.min(1, (p - .2) * 1.8));
      nle.style.setProperty('--t', t.toFixed(4));
      const code = tc(Math.round(t * 30 * 24)); nleTcs.forEach(el => { el.textContent = code; });
    }
    if (process && stageTrack) {
      const r = process.getBoundingClientRect(), span = r.height - innerHeight * .5;
      process.style.setProperty('--sp', Math.max(0, Math.min(1, (innerHeight * .5 - r.top) / Math.max(1, span))).toFixed(4));
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // Film band: speed and lean follow how fast the page is scrolled.
  const band = $('.lx-band'), filmAnims = () => $$('.lx-marquee-track, .st-edge-track, .st-sprockets').flatMap(el => el.getAnimations({ subtree: true }));
  $$('.st-edge-track').forEach(t => [...t.children].forEach(c => t.append(c.cloneNode(true))));
  let lastScroll = scrollY, velocity = 0, filmRaf = 0;
  const film = () => {
    velocity *= .9;
    const rate = 1 + Math.min(5, Math.abs(velocity) / 18);
    filmAnims().forEach(a => { a.playbackRate = rate; });
    band.style.setProperty('--lean', `${Math.max(-6, Math.min(6, velocity / 12)).toFixed(2)}deg`);
    filmRaf = Math.abs(velocity) > .2 ? requestAnimationFrame(film) : 0;
    if (!filmRaf) { filmAnims().forEach(a => { a.playbackRate = 1; }); band.style.setProperty('--lean', '0deg'); }
  };
  if (band) addEventListener('scroll', () => {
    const y = scrollY; velocity = velocity * .6 + (y - lastScroll) * .4; lastScroll = y;
    if (!band.classList.contains('is-live') || quiet()) return;
    if (!filmRaf) filmRaf = requestAnimationFrame(film);
  }, { passive: true });

  // Services: the page scroll scrubs the timeline. The block stays pinned; each quarter of the track is one step.
  const sv = $('.sv'), svScroll = $('.sv-scroll');
  if (sv && svScroll) {
    const clips = $$('.sv-clip', sv), panels = $$('.sv-screen', sv), head = $('.sv-head', sv), sticky = $('.sv-sticky');
    let idx = -1, svTick = false;
    const show = i => {
      if (i === idx) return;
      idx = i;
      clips.forEach((c, k) => { const on = k === i; c.setAttribute('aria-selected', String(on)); c.tabIndex = on ? 0 : -1; c.classList.toggle('is-done', k < i); });
      panels.forEach((pn, k) => { const on = k === i; pn.hidden = !on; pn.classList.toggle('is-active', on); if (on) { const v = $('.st-ui, .sv-chat', pn); if (v) { v.classList.remove('is-live'); void v.offsetWidth; v.classList.add('is-live'); } } });
    };
    const scrub = () => {
      svTick = false;
      const r = svScroll.getBoundingClientRect(), travel = Math.max(1, r.height - sticky.offsetHeight);
      const top = parseFloat(getComputedStyle(sticky).top) || 0;
      const p = Math.max(0, Math.min(.9999, (top - r.top) / travel));
      const pos = p * clips.length, i = Math.floor(pos), f = pos - i;
      show(i);
      clips.forEach((c, k) => c.style.setProperty('--f', k < i ? 1 : k === i ? f.toFixed(4) : 0));
      const c = clips[i];
      head.style.transform = `translateX(${(c.offsetLeft + c.offsetWidth * f).toFixed(1)}px)`;
      sv.style.setProperty('--sv-p', p.toFixed(4));
    };
    addEventListener('scroll', () => { if (!svTick) { svTick = true; requestAnimationFrame(scrub); } }, { passive: true });
    addEventListener('resize', scrub);
    const jump = k => {
      const r = svScroll.getBoundingClientRect(), travel = r.height - sticky.offsetHeight, top = parseFloat(getComputedStyle(sticky).top) || 0;
      scrollTo({ top: scrollY + r.top - top + travel * ((k + .02) / clips.length), behavior: quiet() ? 'instant' : 'smooth' });
    };
    clips.forEach((c, k) => c.addEventListener('click', () => jump(k)));
    $('.sv-track', sv).addEventListener('keydown', e => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const k = e.key === 'Home' ? 0 : e.key === 'End' ? clips.length - 1 : Math.max(0, Math.min(clips.length - 1, idx + (e.key === 'ArrowRight' ? 1 : -1)));
      jump(k); clips[k].focus({ preventScroll: true });
    });
    scrub();
  }

  // Reviews: a 3D deck. The front card is readable; the others fan out behind. Swipe, drag, arrows or wait.
  const deck = $('.rv-deck');
  if (deck) {
    const cards = $$('.rv', deck), stage = $('.rv-stage', deck), count = $('.rv-count', deck), bar = $('.rv-bar i', deck), wall = $('#review-wall');
    const n = cards.length, AUTO = 6000;
    let at = 0, timer = 0, startX = null, inView = false, hover = false;
    const size = () => { stage.style.height = `${Math.max(...cards.map(c => c.offsetHeight))}px`; };
    const lay = () => {
      cards.forEach((c, i) => {
        let d = i - at; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
        c.style.setProperty('--d', d); c.style.setProperty('--ad', Math.abs(d));
        c.classList.toggle('is-front', d === 0);
        c.setAttribute('aria-hidden', String(d !== 0));
      });
      count.textContent = `${String(at + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      bar.classList.remove('run'); void bar.offsetWidth;
      clearTimeout(timer);
      if (inView && !hover && !quiet() && !wall.classList.contains('wall-paused')) { bar.classList.add('run'); timer = setTimeout(() => go(1), AUTO); }
    };
    const go = step => { at = (at + step + n) % n; lay(); };
    $('.rv-prev', deck).addEventListener('click', () => go(-1));
    $('.rv-next', deck).addEventListener('click', () => go(1));
    stage.addEventListener('click', e => { const c = e.target.closest('.rv'); if (c && !c.classList.contains('is-front')) go(Number(c.style.getPropertyValue('--d'))); });
    stage.addEventListener('pointerdown', e => { startX = e.clientX; });
    addEventListener('pointerup', e => { if (startX === null) return; const dx = e.clientX - startX; startX = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); });
    deck.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
    deck.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; lay(); } });
    deck.addEventListener('pointerleave', () => { hover = false; lay(); });
    $('#reviews-pause')?.addEventListener('click', () => setTimeout(lay));
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; lay(); }, { threshold: .3 }).observe(deck);
    addEventListener('resize', size);
    $$('img', deck).forEach(img => img.addEventListener('load', size, { once: true }));
    size(); lay();
  }

  // Header: smart hide, dark tone over dark zones, page progress, and the phone section chip.
  const header = $('.site-header'), menu = $('#mobile-menu');
  const darkZones = $$('.lx-band, .contact-panel');
  const chapters = $$('main > section[id]').filter(s => s.id !== 'top');
  const names = { about: 'About', work: 'Work', services: 'Services', process: 'Process', pricing: 'Pricing', reviews: 'Reviews', faq: 'FAQ', contact: 'Contact' };
  const chipNo = $('.st-chip-no'), chipRoll = $('.st-chip-roll');
  let lastY = scrollY, chipId = '', headTick = false;
  const setChip = section => {
    if (!chipRoll || section.id === chipId) return;
    chipId = section.id;
    chipNo.textContent = ($('.eyebrow', section)?.dataset.lxIndex || '').replace(/[()]/g, '') || String(chapters.indexOf(section) + 1).padStart(2, '0');
    const label = names[section.id] || section.id;
    const old = $$(':scope > span', chipRoll);
    if (quiet()) { chipRoll.innerHTML = `<span>${label}</span>`; return; }
    const next = document.createElement('span'); next.textContent = label; next.className = 'is-in';
    old.forEach(o => { o.classList.add('is-out'); setTimeout(() => o.remove(), 520); });
    chipRoll.append(next);
    requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('is-in')));
  };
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
    const current = chapters.filter(s => s.offsetParent && s.getBoundingClientRect().top < h + 40).at(-1);
    root.classList.toggle('st-chip-on', !!current && y > innerHeight * .5);
    if (current) setChip(current);
  };
  addEventListener('scroll', () => { if (!headTick) { headTick = true; requestAnimationFrame(onHeader); } }, { passive: true });
  addEventListener('resize', onHeader);
  window.addEventListener('tanzib:page', onHeader);
  onHeader();

})();
