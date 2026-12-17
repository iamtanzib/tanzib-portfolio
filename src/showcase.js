/* Showcase: work grid with an inline player, the hero "now playing" stage and the testimonials. */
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
  const byId = id => projects.find(p => p.id === id);
  const cats = Object.keys(CATS).filter(k => projects.some(p => p.category === k));
  const tall = p => p.category === 'short';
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
    el.classList.remove('is-playing', 'is-paused', 'is-loading'); el.style.removeProperty('--p');
    active = null;
  };
  const play = el => {
    const p = byId(el.dataset.id); if (!p) return;
    if (active?.el === el) return setPaused(!el.classList.contains('is-paused'));
    stop();
    $('video.vm-prev', el)?.pause();
    const v = document.createElement('video');
    Object.assign(v, { playsInline: true, preload: 'auto', src: safe(p.videoUrl) });
    v.className = 'vm-full'; if (safe(p.poster)) v.poster = safe(p.poster);
    el.append(v); el.insertAdjacentHTML('beforeend', controls);
    el.classList.add('is-playing', 'is-loading');
    active = { el, v };
    v.addEventListener('timeupdate', sync);
    v.addEventListener('loadedmetadata', sync);
    v.addEventListener('waiting', () => el.classList.add('is-loading'));
    v.addEventListener('playing', () => el.classList.remove('is-loading'));
    v.addEventListener('ended', () => { if (active?.v === v) { setPaused(true); v.currentTime = 0; } });
    v.play().catch(() => { v.muted = true; $('.vc-mute', el).innerHTML = ICON.mute; v.play().catch(() => setPaused(true)); });
    watch.observe(el);
  };
  const watch = new IntersectionObserver(es => es.forEach(e => { if (active?.el === e.target && e.intersectionRatio < .2 && !document.fullscreenElement) setPaused(true); }), { threshold: [0, .2] });
  document.addEventListener('click', e => {
    const el = e.target.closest('.vm[data-id]'); if (!el) return;
    const b = e.target.closest('.vc-btn');
    if (!b) { if (!e.target.closest('.vc')) play(el); return; }
    if (active?.el !== el) return;
    const v = active.v;
    if (b.matches('.vc-toggle')) setPaused(!el.classList.contains('is-paused'));
    else if (b.matches('.vc-mute')) { v.muted = !v.muted; b.innerHTML = v.muted ? ICON.mute : ICON.sound; b.setAttribute('aria-label', v.muted ? 'Unmute' : 'Mute'); }
    else if (b.matches('.vc-full')) {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
      else v.webkitEnterFullscreen?.();
    }
  });
  document.addEventListener('input', e => { if (e.target.matches('.vc-seek') && active && active.v.duration) { active.v.currentTime = e.target.value / 1000 * active.v.duration; sync(); } });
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
      <button class="vm-start" type="button" aria-label="Play ${esc(p.title)}${p.client ? `, ${esc(p.client)}` : ''}"><span class="vm-ic">${ICON.play}</span>${esc(p.duration || 'Play')}</button>
    </div>
    <div class="wk-info"><p class="wk-client">${esc(p.client || '')}</p><h3>${esc(p.title)}</h3><p class="wk-type">${esc(p.type || '')}</p></div>
  </article>`;
  const render = cat => {
    stop();
    current = cats.includes(cat) ? cat : cats[0];
    $$('[role=tab]', tabs).forEach(t => { const on = t.dataset.cat === current; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const list = projects.filter(p => p.category === current);
    const shown = expanded || list.length <= PAGE + 1 ? list : list.slice(0, PAGE);
    grid.className = `wk-grid ${current === 'short' ? 'is-tall' : 'is-wide'}`;
    grid.innerHTML = shown.map(card).join('') + (shown.length < list.length ? `<p class="wk-all"><button class="button button-ghost" type="button">Show all ${list.length} ${esc(CATS[current].toLowerCase())}</button></p>` : '');
    $$('.wk-card', grid).forEach(c => seen.observe(c));
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); } }), { threshold: .08 });
  tabs.innerHTML = cats.map(k => `<button role="tab" type="button" data-cat="${k}" aria-controls="project-grid">${esc(CATS[k])}<span>${projects.filter(p => p.category === k).length}</span></button>`).join('');
  tabs.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (!t) return; expanded = false; render(t.dataset.cat); const u = new URL(location.href); u.searchParams.set('work', current); history.replaceState(history.state, '', u); });
  tabs.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const i = (cats.indexOf(current) + (e.key === 'ArrowRight' ? 1 : cats.length - 1)) % cats.length;
    render(cats[i]); $(`[data-cat="${cats[i]}"]`, tabs).focus();
  });
  grid.addEventListener('click', e => { if (e.target.closest('.wk-all')) { expanded = true; render(current); } });
  const sub = $('#work-sub'); if (sub) sub.textContent = `${projects.length} videos for real clients. Press play and it runs right here. Want it bigger? Hit full screen.`;
  // experience.js switches between the home and /work views through this hook.
  window.selectPortfolioCategory = cat => { expanded = cat === 'all'; render(cat); };
  render(new URL(location.href).searchParams.get('work'));
  window.tzMedia = { stop };

  // ---- Hero: one big "now playing" reel, the next ones as thumbnails on the side.
  const stage = $('#hero-stage'), reels = projects.filter(p => tall(p) && safe(p.preview)).slice(0, 4);
  if (stage && reels.length) {
    let at = 0;
    const draw = () => {
      stop();
      const p = reels[at];
      stage.innerHTML = `<div class="vm hs-vm" data-id="${esc(p.id)}">
        <img class="vm-poster" src="${esc(safe(p.poster))}" alt="">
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
  const logo = k => k === 'slack'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e01e5a" d="M5 15a2 2 0 1 1-2-2h2zm1 0a2 2 0 0 1 4 0v5a2 2 0 0 1-4 0z"/><path fill="#36c5f0" d="M9 5a2 2 0 1 1 2-2v2zm0 1a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4z"/><path fill="#2eb67d" d="M19 9a2 2 0 1 1 2 2h-2zm-1 0a2 2 0 0 1-4 0V4a2 2 0 0 1 4 0z"/><path fill="#ecb22e" d="M15 19a2 2 0 1 1-2 2v-2zm0-1a2 2 0 0 1 0-4h5a2 2 0 0 1 0 4z"/></svg>'
    : `<img src="assets/social/${k === 'whatsapp' ? 'whatsapp' : 'instagram'}.svg" alt="" width="16" height="16">`;
  const tcard = (t, clone) => {
    const k = String(t.platform || '').toLowerCase(), photo = safe(t.avatar);
    return `<figure class="tm-card tm-${esc(t.color || 'blue')}"${clone ? ' aria-hidden="true"' : ''}>
      <span class="tm-q" aria-hidden="true">“</span>
      <blockquote>${esc(t.text)}</blockquote>
      <figcaption>${photo ? `<img src="${esc(photo)}" alt="" width="44" height="44" loading="lazy" decoding="async">` : `<span class="tm-ini">${esc(t.initials || t.name[0])}</span>`}<span><b>${esc(t.name)}</b><small>${esc(t.role || 'Client')}</small></span><em class="tm-app tm-app-${esc(k)}" title="Sent on ${esc(t.platform)}">${logo(k)}<span class="sr-only">Sent on ${esc(t.platform)}</span></em></figcaption>
    </figure>`;
  };
  const track = $('#message-track');
  if (track && people.length) {
    const lanes = [people, [...people].reverse().map((_, i, a) => a[(i + 2) % a.length])];
    track.className = 'tm-lanes';
    track.innerHTML = lanes.map((list, n) => `<div class="tm-lane tm-lane-${n}" style="--tm-dur:${list.length * 10 + n * 6}s"><div class="tm-track">${[false, true].map(clone => `<div class="tm-group"${clone || n ? ' aria-hidden="true"' : ''}>${list.map(t => tcard(t, clone || n)).join('')}</div>`).join('')}</div></div>`).join('');
    const apps = [...new Set(people.map(t => t.platform).filter(Boolean))];
    const sum = $('.tm-sum [data-cms-text]');
    if (sum && !data.copy?.['reviews-3']) sum.textContent = `5.0 from ${people.length} clients, word for word from ${apps.length > 1 ? `${apps.slice(0, -1).join(', ')} and ${apps.at(-1)}` : apps[0]}.`;
  }
  const lead = people.find(t => safe(t.avatar));
  const proof = $('.hero-proof');
  if (lead && proof) {
    $('p', proof).textContent = `“${lead.text}”`; $('p', proof).removeAttribute('data-cms-text');
    $(':scope>div', proof).innerHTML = `<img class="proof-photo" src="${esc(safe(lead.avatar))}" alt="" width="64" height="64"><strong>${esc(lead.name)}</strong><span class="proof-role">${esc(lead.role || 'Client')}</span>`;
    proof.classList.add('is-real');
  }
  const yr = $('#rc-year'); if (yr) yr.textContent = new Date().getFullYear();
})();
