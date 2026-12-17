/* Showcase: work grid with an inline player, the hero "now playing" stage and the testimonials. */
(() => {
  'use strict';
  const data = window.PORTFOLIO;
  if (!data) return;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = v => { if (!v) return ''; if (/^(assets\/|\/v\/)/.test(v)) return v; try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const icon = n => `<svg class="icon" aria-hidden="true"><use href="#${n}"/></svg>`;
  const quiet = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const CATS = Object.fromEntries((data.categories || [{ id: 'short', label: 'Short-form' }, { id: 'long', label: 'YouTube & VSL' }, { id: 'podcast', label: 'Cold opens' }]).map(c => [c.id, c.label]));
  const projects = (data.projects || []).filter(p => p.visible !== false && safe(p.videoUrl || p.poster));
  const byId = id => projects.find(p => p.id === id);
  const cats = Object.keys(CATS).filter(k => projects.some(p => p.category === k));
  const tall = p => p.orientation ? p.orientation === 'vertical' : p.category === 'short';
  // Phones and tablets get the 720p file: it starts faster and doesn't stall on mobile data.
  const small = () => matchMedia('(max-width: 1100px)').matches || navigator.connection?.saveData || /(^|-)(2g|3g)$/.test(navigator.connection?.effectiveType || '');
  const src = p => safe(small() && p.videoSd ? p.videoSd : p.videoUrl || p.videoSd);
  const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const PAGE = 6;

  // ---- Inline player. Any .vm[data-id] element can play its project in place.
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="m16 9 5 6m0-6-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
  };
  const controls = `<div class="vc" aria-label="Video controls"><input class="vc-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"><div class="vc-row"><button class="vc-btn vc-toggle" type="button" aria-label="Pause">${ICON.pause}</button><span class="vc-time">0:00</span><button class="vc-btn vc-mute" type="button" aria-label="Mute">${ICON.sound}</button><button class="vc-btn vc-full" type="button" aria-label="Full screen">${ICON.full}</button></div></div><span class="vc-spin" aria-hidden="true"></span>`;
  let active = null;
  const sync = () => {
    if (!active) return;
    const { el, v } = active, d = v.duration || 0, f = d ? v.currentTime / d : 0;
    el.style.setProperty('--p', f.toFixed(4));
    const seek = $('.vc-seek', el); if (seek && document.activeElement !== seek) seek.value = Math.round(f * 1000);
    $('.vc-time', el).textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
  };
  const setPaused = paused => {
    if (!active) return;
    const { el, v } = active;
    el.classList.toggle('is-paused', paused);
    if (paused) v.pause(); else v.play().catch(() => {});
    const b = $('.vc-toggle', el); b.innerHTML = paused ? ICON.play : ICON.pause; b.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  };
  const stop = () => {
    if (!active) return;
    const { el, v } = active;
    v.pause(); v.remove(); $('.vc', el)?.remove(); $('.vc-spin', el)?.remove();
    el.classList.remove('is-playing', 'is-paused', 'is-loading', 'is-started', 'ui'); el.style.removeProperty('--p');
    active = null;
  };
  const play = el => {
    const p = byId(el.dataset.id); if (!p) return;
    if (active?.el === el) return setPaused(!el.classList.contains('is-paused'));
    stop();
    $('video.vm-prev', el)?.pause();
    const v = document.createElement('video');
    Object.assign(v, { playsInline: true, preload: 'auto', src: src(p) });
    v.className = 'vm-full'; if (safe(p.poster)) v.poster = safe(p.poster);
    el.append(v); el.insertAdjacentHTML('beforeend', controls);
    el.classList.add('is-playing', 'is-loading');
    active = { el, v };
    v.addEventListener('timeupdate', sync);
    v.addEventListener('loadedmetadata', sync);
    v.addEventListener('waiting', () => el.classList.add('is-loading'));
    v.addEventListener('playing', () => el.classList.remove('is-loading'));
    v.addEventListener('loadeddata', () => el.classList.add('is-started'), { once: true });
    v.addEventListener('ended', () => { if (active?.v === v) { setPaused(true); v.currentTime = 0; } });
    v.play().catch(() => { v.muted = true; $('.vc-mute', el).innerHTML = ICON.mute; v.play().catch(() => setPaused(true)); });
    watch.observe(el);
  };
  const watch = new IntersectionObserver(es => es.forEach(e => { if (active?.el === e.target && e.intersectionRatio < .2 && !document.fullscreenElement) setPaused(true); }), { threshold: [0, .2] });
  let uiTimer, touch = false;
  const showUi = el => { el.classList.add('ui'); clearTimeout(uiTimer); uiTimer = setTimeout(() => { if (!el.classList.contains('is-paused')) el.classList.remove('ui'); }, 2500); };
  document.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, { passive: true, capture: true });
  document.addEventListener('click', e => {
    const el = e.target.closest('.vm[data-id]'); if (!el) return;
    const b = e.target.closest('.vc-btn');
    if (!b) {
      if (e.target.closest('.vc')) return showUi(el);
      if (touch && active?.el === el && !el.classList.contains('is-paused') && !el.classList.contains('ui')) return showUi(el);
      play(el); return showUi(el);
    }
    if (active?.el !== el) return;
    showUi(el);
    const v = active.v;
    if (b.matches('.vc-toggle')) setPaused(!el.classList.contains('is-paused'));
    else if (b.matches('.vc-mute')) { v.muted = !v.muted; b.innerHTML = v.muted ? ICON.mute : ICON.sound; b.setAttribute('aria-label', v.muted ? 'Unmute' : 'Mute'); }
    else if (b.matches('.vc-full')) {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
      else v.webkitEnterFullscreen?.();
    }
  });
  document.addEventListener('input', e => { if (e.target.matches('.vc-seek') && active && active.v.duration) { showUi(active.el); active.v.currentTime = e.target.value / 1000 * active.v.duration; sync(); } });
  document.addEventListener('keydown', e => { if (e.key === ' ' && active && e.target.closest?.('.vm') === active.el && !e.target.matches('input')) { e.preventDefault(); setPaused(!active.el.classList.contains('is-paused')); } });

  // Muted preview loops on hover (desktop) only; files load on first hover.
  const preview = (el, on) => {
    const v = $('video.vm-prev', el); if (!v || el.classList.contains('is-playing')) return;
    if (!on || quiet()) return v.pause();
    if (!v.src) { v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.src = v.dataset.src; }
    v.play().catch(() => {});
  };
  document.addEventListener('pointerover', e => { const el = e.target.closest('.wk-grid .vm'); if (el && hover.matches && !el.contains(e.relatedTarget)) preview(el, true); });
  document.addEventListener('pointerout', e => { const el = e.target.closest('.wk-grid .vm'); if (el && hover.matches && !el.contains(e.relatedTarget)) preview(el, false); });

  // ---- Work grid: tabs, no sideways scrolling.
  const tabs = $('.wk-tabs'), grid = $('#project-grid');
  let current = cats[0], expanded = false;
  const card = (p, i) => `<article class="wk-card" style="--i:${i % 6}">
    <div class="vm ${tall(p) ? 'is-tall' : 'is-wide'}" data-id="${esc(p.id)}">
      ${safe(p.poster) ? `<img class="vm-poster" src="${esc(safe(p.poster))}" alt="" loading="lazy" decoding="async">` : ''}
      ${safe(p.preview) ? `<video class="vm-prev" muted loop playsinline preload="none" aria-hidden="true" data-src="${esc(safe(p.preview))}"></video>` : ''}
      ${p.type ? `<span class="wk-badge">${esc(p.type)}</span>` : ''}
      <button class="vm-start" type="button" aria-label="Play ${esc(p.title)}${p.client ? `, ${esc(p.client)}` : ''}"><span class="vm-ic">${ICON.play}</span>${esc(p.duration || 'Play')}</button>
    </div>
  </article>`;
  const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const DOWN = UP.replace('m6 15 6-6 6 6', 'm6 9 6 6 6-6');
  let swap;
  // Tab changes fade the grid out, swap the cards, and let them rise back in.
  const render = (cat, animate) => {
    if (animate && !quiet()) { grid.classList.add('is-swapping'); clearTimeout(swap); swap = setTimeout(() => { draw(cat); grid.classList.remove('is-swapping'); }, 220); return; }
    draw(cat);
  };
  const draw = cat => {
    stop();
    current = cats.includes(cat) ? cat : cats[0];
    $$('[role=tab]', tabs).forEach(t => { const on = t.dataset.cat === current; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const list = projects.filter(p => p.category === current);
    const shown = expanded || list.length <= PAGE + 1 ? list : list.slice(0, PAGE);
    grid.className = `wk-grid ${list.every(tall) ? 'is-tall' : 'is-wide'}`;
    const more = list.length > PAGE + 1;
    grid.innerHTML = shown.map(card).join('') + (more ? `<p class="wk-all"><button class="wk-toggle" type="button" aria-expanded="${expanded}">${expanded ? `Show less ${UP}` : `Show all ${list.length} ${DOWN}`}</button></p>` : '');
    $$('.wk-card', grid).forEach(c => seen.observe(c));
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } }), { threshold: .08 });
  tabs.innerHTML = cats.map(k => `<button role="tab" type="button" data-cat="${k}" aria-controls="project-grid">${esc(CATS[k])}<span>${projects.filter(p => p.category === k).length}</span></button>`).join('');
  tabs.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (!t || t.dataset.cat === current) return; expanded = false; render(t.dataset.cat, true); try { const u = new URL(location.href); u.searchParams.set('work', current); history.replaceState(history.state, '', u); } catch {} });
  tabs.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const i = (cats.indexOf(current) + (e.key === 'ArrowRight' ? 1 : cats.length - 1)) % cats.length;
    render(cats[i], true); $(`[data-cat="${cats[i]}"]`, tabs).focus();
  });
  grid.addEventListener('click', e => {
    if (!e.target.closest('.wk-toggle')) return;
    const closing = expanded; expanded = !expanded; render(current);
    // Collapsing moves the page up a lot: bring the tabs back into view smoothly.
    if (closing) tabs.scrollIntoView({ behavior: quiet() ? 'instant' : 'smooth', block: 'center' });
    else $('.wk-card:nth-child(' + (PAGE + 1) + ') .vm-start', grid)?.focus({ preventScroll: true });
  });
  // experience.js switches between the home and /work views through this hook.
  window.selectPortfolioCategory = cat => { expanded = cat === 'all'; render(cat); };
  render(new URL(location.href).searchParams.get('work'));
  grid.querySelector('.wk-seo')?.remove();
  window.tzMedia = { stop };

  // ---- Hero: one big "now playing" reel, the next ones as thumbnails on the side.
  const stage = $('#hero-stage'), reels = projects.filter(p => tall(p) && safe(p.preview)).slice(0, 4);
  if (stage && reels.length) {
    let at = 0;
    const draw = () => {
      stop();
      const p = reels[at];
      stage.innerHTML = `<div class="vm hs-vm" data-id="${esc(p.id)}">
        <img class="vm-poster" src="${esc(safe(p.poster))}" alt="" fetchpriority="high" decoding="async">
        <video class="vm-prev" muted loop playsinline autoplay preload="auto" aria-hidden="true" onplaying="this.classList.add('on')" src="${esc(safe(p.preview))}" poster="${esc(safe(p.poster))}"></video>
        <span class="hs-label"><small>Now playing</small><b>${esc(p.client)}</b><span>${esc(p.title)}</span></span>
        <button class="vm-start hs-start" type="button" aria-label="Play ${esc(p.title)} with sound"><span class="vm-ic">${ICON.play}</span>Play with sound · ${esc(p.duration)}</button>
      </div>
      <div class="hs-rail" role="group" aria-label="More reels">${reels.map((r, i) => i === at ? '' : `<button type="button" data-at="${i}" aria-label="Show ${esc(r.client)}"><img src="${esc(safe(r.poster))}" alt="" loading="lazy"></button>`).join('')}</div>`;
      const v = $('video', stage); if (quiet()) v.removeAttribute('autoplay'), v.pause();
    };
    stage.addEventListener('click', e => { const b = e.target.closest('.hs-rail button'); if (b) { at = Number(b.dataset.at); draw(); } });
    draw();
    new IntersectionObserver(([e]) => { const v = $('video.vm-prev', stage); if (!v || stage.querySelector('.is-playing')) return; if (e.isIntersecting && !quiet()) v.play().catch(() => {}); else v.pause(); }, { threshold: .2 }).observe(stage);
  }

  // ---- Testimonials: two rows drifting in opposite directions. Pause on hover; swipe on phones.
  const people = (data.testimonials || []).filter(t => t.text);
  const GLYPH = {
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.7.22 1.35.19 1.86.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>'
  };
  const logo = k => k === 'slack'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e01e5a" d="M5 15a2 2 0 1 1-2-2h2zm1 0a2 2 0 0 1 4 0v5a2 2 0 0 1-4 0z"/><path fill="#36c5f0" d="M9 5a2 2 0 1 1 2-2v2zm0 1a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4z"/><path fill="#2eb67d" d="M19 9a2 2 0 1 1 2 2h-2zm-1 0a2 2 0 0 1-4 0V4a2 2 0 0 1 4 0z"/><path fill="#ecb22e" d="M15 19a2 2 0 1 1-2 2v-2zm0-1a2 2 0 0 1 0-4h5a2 2 0 0 1 0 4z"/></svg>'
    : GLYPH[k] || `<span aria-hidden="true">${esc(k.slice(0, 1).toUpperCase())}</span>`;
  const tcard = (t, clone) => {
    const k = String(t.platform || '').toLowerCase(), photo = safe(t.avatar);
    return `<figure class="tm-card tm-${esc(t.color || 'blue')}"${clone ? ' aria-hidden="true"' : ''}>
      <span class="tm-q" aria-hidden="true">“</span>
      <blockquote>${esc(t.text)}</blockquote>
      <figcaption>${photo ? `<img class="tm-photo" src="${esc(photo)}" alt="" width="44" height="44" loading="lazy" decoding="async">` : `<span class="tm-ini">${esc(t.initials || t.name[0])}</span>`}<span><b>${esc(t.name)}</b><small>${esc(t.role || 'Client')}</small></span><em class="tm-app tm-app-${esc(k)}" title="Sent on ${esc(t.platform)}">${logo(k)}<span class="sr-only">Sent on ${esc(t.platform)}</span></em></figcaption>
    </figure>`;
  };
  const track = $('#message-track');
  if (track && people.length) {
    const lanes = [people];
    track.className = 'tm-lanes';
    track.innerHTML = lanes.map((list, n) => `<div class="tm-lane tm-lane-${n}" style="--tm-dur:${list.length * 10 + n * 6}s"><div class="tm-track">${[false, true].map(clone => `<div class="tm-group"${clone || n ? ' aria-hidden="true"' : ''}>${list.map(t => tcard(t, clone || n)).join('')}</div>`).join('')}</div></div>`).join('');
  }
  // Touch screens: no hover marquee, so the row glides on its own and still swipes. A touch pauses it; it carries on after.
  const lane = track && $('.tm-lane-0', track);
  if (lane && matchMedia('(hover: none)').matches && !quiet()) {
    lane.classList.add('is-auto');
    const group = $('.tm-group', lane);
    let pos = lane.scrollLeft, last = 0, held = false, on = false, resume;
    const step = t => {
      if (!on) return;
      if (!held && last) { const w = group.offsetWidth; pos += Math.min(t - last, 50) * .03; if (pos >= w) pos -= w; if (pos < 0) pos += w; lane.scrollLeft = pos; }
      last = t; requestAnimationFrame(step);
    };
    const hold = () => { held = true; clearTimeout(resume); };
    const release = () => { clearTimeout(resume); resume = setTimeout(() => { pos = lane.scrollLeft; held = false; }, 2500); };
    lane.addEventListener('touchstart', hold, { passive: true });
    lane.addEventListener('touchend', release, { passive: true });
    lane.addEventListener('touchcancel', release, { passive: true });
    new IntersectionObserver(([e]) => { on = e.isIntersecting; last = 0; if (on) requestAnimationFrame(step); }).observe(lane);
  }
  const lead = people.find(t => safe(t.avatar));
  const proof = $('.hero-proof');
  if (lead && proof) {
    $('p', proof).textContent = `“${lead.text}”`; $('p', proof).removeAttribute('data-cms-text');
    $(':scope>div', proof).innerHTML = `<img class="proof-photo" src="${esc(safe(lead.avatar))}" alt="" width="64" height="64"><strong>${esc(lead.name)}</strong><span class="proof-role">${esc(lead.role || 'Client')}</span>`;
    proof.classList.add('is-real');
  }
  
})();
