/* Showcase: real work grid with hover previews, the video player, testimonials and the hero reel. */
(() => {
  'use strict';
  const data = window.PORTFOLIO;
  if (!data) return;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = v => { if (!v) return ''; if (/^(assets\/|\/media\/)/.test(v)) return v; try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const icon = n => `<svg class="icon" aria-hidden="true"><use href="#${n}"/></svg>`;
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const CATS = { short: 'Short-form', long: 'YouTube & VSL', podcast: 'Podcasts', motion: 'Motion graphics', graphics: 'Thumbnails' };
  const projects = (data.projects || []).filter(p => p.visible !== false && safe(p.videoUrl || p.poster));
  const cats = Object.keys(CATS).filter(k => projects.some(p => p.category === k));
  const vertical = p => p.category === 'short';

  // Muted preview loops: the file loads only when a card is hovered (desktop) or mostly on screen (phones).
  const startPreview = v => {
    if (quiet() || !v) return;
    if (!v.src && v.dataset.src) { v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.src = v.dataset.src; }
    v.play().catch(() => {});
  };
  const stopPreview = v => { v?.pause(); };
  const seen = new IntersectionObserver(es => es.forEach(e => {
    const v = $('video', e.target);
    if (e.intersectionRatio >= .75 && !hover.matches) startPreview(v); else stopPreview(v);
  }), { threshold: [0, .75] });
  const inViewOnce = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); inViewOnce.unobserve(e.target); } }), { threshold: .1 });

  // Work grid.
  const tabs = $('.wk-tabs'), grid = $('#project-grid');
  let current = cats[0];
  const card = (p, i) => `<article class="wk-card ${vertical(p) ? 'is-tall' : 'is-wide'}" style="--i:${i % 6}">
    <button class="media-slot wk-media" type="button" data-id="${esc(p.id)}" aria-label="Play ${esc(p.title)}${p.client ? ` for ${esc(p.client)}` : ''}">
      ${safe(p.poster) ? `<img src="${esc(safe(p.poster))}" alt="" loading="lazy" decoding="async">` : ''}
      ${safe(p.preview) ? `<video muted loop playsinline preload="none" aria-hidden="true" data-src="${esc(safe(p.preview))}"></video>` : ''}
      <span class="wk-shade" aria-hidden="true"></span>
      <span class="wk-type">${esc(p.type || '')}</span>
      ${p.duration ? `<span class="wk-dur">${esc(p.duration)}</span>` : ''}
      <span class="slot-play wk-play" aria-hidden="true">${icon('play')}</span>
    </button>
    <div class="wk-info"><p class="wk-client">${esc(p.client || '')}</p><h3>${esc(p.title)}</h3></div>
  </article>`;
  const render = cat => {
    current = cats.includes(cat) ? cat : cats[0];
    $$('[role=tab]', tabs).forEach(t => { const on = t.dataset.cat === current; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const list = projects.filter(p => p.category === current);
    grid.className = `wk-grid ${current === 'short' ? 'is-tall' : 'is-wide'}`;
    grid.innerHTML = list.map(card).join('') || '<p>New work coming soon.</p>';
    $$('.wk-card', grid).forEach(c => { seen.observe(c); inViewOnce.observe(c); });
    grid.scrollLeft = 0; arrows();
  };
  const back = $('.wk-back'), fwd = $('.wk-fwd');
  const arrows = () => { if (!back) return; back.disabled = grid.scrollLeft < 4; fwd.disabled = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 4; };
  back?.addEventListener('click', () => grid.scrollBy({ left: -grid.clientWidth * .8, behavior: quiet() ? 'instant' : 'smooth' }));
  fwd?.addEventListener('click', () => grid.scrollBy({ left: grid.clientWidth * .8, behavior: quiet() ? 'instant' : 'smooth' }));
  grid.addEventListener('scroll', arrows, { passive: true });
  addEventListener('resize', arrows);
  tabs.innerHTML = cats.map(k => `<button role="tab" type="button" data-cat="${k}" aria-controls="project-grid">${esc(CATS[k])}<span>${projects.filter(p => p.category === k).length}</span></button>`).join('');
  tabs.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) { render(t.dataset.cat); const u = new URL(location.href); u.searchParams.set('work', current); history.replaceState(history.state, '', u); } });
  tabs.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const i = (cats.indexOf(current) + (e.key === 'ArrowRight' ? 1 : cats.length - 1)) % cats.length;
    render(cats[i]); $(`[data-cat="${cats[i]}"]`, tabs).focus();
  });
  grid.addEventListener('pointerover', e => { const m = e.target.closest('.wk-media'); if (m && hover.matches && !m.contains(e.relatedTarget)) startPreview($('video', m)); });
  grid.addEventListener('pointerout', e => { const m = e.target.closest('.wk-media'); if (m && hover.matches && !m.contains(e.relatedTarget)) stopPreview($('video', m)); });
  grid.addEventListener('click', e => { const m = e.target.closest('.wk-media'); if (m) open(m.dataset.id); });
  // experience.js switches between the home and /work views through this hook.
  window.selectPortfolioCategory = cat => render(cat);
  render(new URL(location.href).searchParams.get('work'));

  // Player: native controls (smooth everywhere, real fullscreen on phones) in a frame sized to the video.
  const dialog = $('#video-dialog'), content = $('#video-content');
  let list = [], at = 0, lastFocus;
  dialog.classList.add('vp');
  dialog.insertAdjacentHTML('beforeend', `<button class="vp-nav vp-prev" type="button" aria-label="Previous video">${icon('arrow')}</button><button class="vp-nav vp-next" type="button" aria-label="Next video">${icon('arrow')}</button>`);
  $('#video-dialog-caption').insertAdjacentHTML('afterend', `<div class="vp-cta"><span>Want an edit like this?</span><a class="button button-small" data-book-call href="${esc(data.bookingUrl)}">Book a call ${icon('diagonal')}</a><a class="text-link" href="${esc(data.whatsappUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp ${icon('diagonal')}</a></div>`);
  const show = () => {
    const p = list[at];
    $('#video-dialog-kind').textContent = p.client || p.type || '';
    $('#video-dialog-title').textContent = p.title;
    $('#video-dialog-caption').textContent = [p.type, p.duration].filter(Boolean).join(' · ');
    dialog.classList.toggle('is-tall', vertical(p));
    const poster = safe(p.poster);
    dialog.style.setProperty('--vp-bg', poster ? `url("${poster}")` : 'none');
    const v = document.createElement('video');
    Object.assign(v, { controls: true, playsInline: true, autoplay: true, preload: 'auto', src: safe(p.videoUrl) });
    if (poster) v.poster = poster;
    v.setAttribute('controlsList', 'nodownload');
    const frame = document.createElement('div'); frame.className = 'vp-frame is-loading';
    frame.innerHTML = '<span class="vp-spin" aria-hidden="true"></span>';
    frame.prepend(v);
    v.addEventListener('waiting', () => frame.classList.add('is-loading'));
    ['playing', 'canplay'].forEach(ev => v.addEventListener(ev, () => frame.classList.remove('is-loading')));
    v.addEventListener('error', () => { frame.classList.remove('is-loading'); $('#video-dialog-caption').textContent = 'This video could not load. Please try again in a moment.'; });
    content.replaceChildren(frame);
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    $$('.vp-nav', dialog).forEach(b => { b.hidden = list.length < 2; });
  };
  const open = id => {
    const p = projects.find(x => x.id === id); if (!p) return;
    $$('.wk-media video').forEach(stopPreview);
    list = projects.filter(x => x.category === p.category); at = list.indexOf(p);
    lastFocus = document.activeElement;
    show();
    document.body.style.overflow = 'hidden';
    if (!dialog.open) dialog.showModal();
  };
  const step = d => { at = (at + d + list.length) % list.length; show(); };
  $('.vp-prev', dialog).addEventListener('click', () => step(-1));
  $('.vp-next', dialog).addEventListener('click', () => step(1));
  dialog.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  $('.dialog-close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { $('video', dialog)?.pause(); content.replaceChildren(); document.body.style.overflow = ''; if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true }); });
  let sx = null;
  content.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  content.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); });
  window.tzMedia = { stop: () => {} };

  // Hero: three real reels, fanned, looping while the hero is on screen.
  const hero = $('#hero-motion'), reels = projects.filter(p => vertical(p) && safe(p.preview)).slice(0, 3);
  if (hero && reels.length) {
    hero.classList.add('hr');
    hero.innerHTML = reels.map((p, i) => `<span class="hr-card hr-${i}"><video muted loop playsinline preload="${i === 0 ? 'auto' : 'none'}" poster="${esc(safe(p.poster))}" data-src="${esc(safe(p.preview))}"></video><b>${esc(p.client)}</b></span>`).join('');
    const vids = $$('video', hero);
    new IntersectionObserver(([e]) => vids.forEach(v => e.isIntersecting ? startPreview(v) : stopPreview(v)), { threshold: .2 }).observe(hero);
    $('.hero-play strong').textContent = 'Watch the work';
    $('.hero-play small').textContent = `${projects.length} real client edits`;
    $('.reel-bottom>span').textContent = 'Real client work';
  }
  $('.hero-play')?.addEventListener('click', () => window.goToPortfolioSection ? window.goToPortfolioSection('#work') : $('#work').scrollIntoView({ behavior: 'smooth' }));

  // Testimonials: a slow marquee of real client words. Pauses on hover; swipe on phones.
  const people = (data.testimonials || []).filter(t => t.text);
  const logo = k => k === 'slack'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e01e5a" d="M5 15a2 2 0 1 1-2-2h2zm1 0a2 2 0 0 1 4 0v5a2 2 0 0 1-4 0z"/><path fill="#36c5f0" d="M9 5a2 2 0 1 1 2-2v2zm0 1a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4z"/><path fill="#2eb67d" d="M19 9a2 2 0 1 1 2 2h-2zm-1 0a2 2 0 0 1-4 0V4a2 2 0 0 1 4 0z"/><path fill="#ecb22e" d="M15 19a2 2 0 1 1-2 2v-2zm0-1a2 2 0 0 1 0-4h5a2 2 0 0 1 0 4z"/></svg>'
    : `<img src="assets/social/${k === 'whatsapp' ? 'whatsapp' : 'instagram'}.svg" alt="" width="22" height="22">`;
  const tcard = (t, clone) => {
    const k = String(t.platform || '').toLowerCase(), photo = safe(t.avatar);
    return `<figure class="tm-card tm-${esc(t.color || 'blue')}"${clone ? ' aria-hidden="true"' : ''}>
      <span class="tm-app tm-app-${esc(k)}" title="Sent on ${esc(t.platform)}">${logo(k)}</span>
      <span class="tm-q" aria-hidden="true">“</span>
      <blockquote>${esc(t.text)}</blockquote>
      <figcaption>${photo ? `<img src="${esc(photo)}" alt="" width="44" height="44" loading="lazy" decoding="async">` : `<span class="tm-ini">${esc(t.initials || t.name[0])}</span>`}<span><b>${esc(t.name)}</b><small>${esc(t.role || 'Client')}</small></span><em>via ${esc(t.platform)}</em></figcaption>
    </figure>`;
  };
  const track = $('#message-track');
  if (track && people.length) {
    track.innerHTML = [false, true].map(clone => `<div class="tm-group"${clone ? ' aria-hidden="true"' : ''}>${people.map(t => tcard(t, clone)).join('')}</div>`).join('');
    track.style.setProperty('--tm-dur', `${people.length * 9}s`);
    const apps = [...new Set(people.map(t => t.platform).filter(Boolean))];
    const sum = $('.tm-sum [data-cms-text]');
    if (sum && !data.copy?.['reviews-3']) sum.textContent = `5.0 from ${people.length} real clients on ${apps.length > 1 ? `${apps.slice(0, -1).join(', ')} and ${apps.at(-1)}` : apps[0]}.`;
  }
  const lead = people.find(t => safe(t.avatar));
  const proof = $('.hero-proof');
  if (lead && proof) {
    $('p', proof).textContent = `“${lead.text}”`; $('p', proof).removeAttribute('data-cms-text');
    $(':scope>div', proof).innerHTML = `<img class="proof-photo" src="${esc(safe(lead.avatar))}" alt="" width="64" height="64"><strong>${esc(lead.name)}</strong><span class="proof-role">${esc(lead.role || 'Client')}</span>`;
    proof.classList.add('is-real');
  }
  const stats = $('.st-stats');
  if (stats) new IntersectionObserver(([e]) => stats.classList.toggle('is-live', e.isIntersecting), { threshold: .2 }).observe(stats);
})();
