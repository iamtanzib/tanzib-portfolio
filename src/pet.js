/* Pip: a small guide that turns a visit into a lead. Drag it anywhere; three taps build a brief for WhatsApp. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const data = window.PORTFOLIO, cfg = data.pet || {};
  const pet = $('#studio-pet'), panel = $('#pet-panel'), toggle = $('#pet-toggle');
  const copy = $('#pet-copy'), actions = $('#pet-actions'), stepEl = $('#pq-step'), hint = $('#pet-hint');
  const root = document.documentElement;
  const reduced = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const recall = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  $('.pet-name').textContent = `${cfg.name || 'Pip'} · Ask me`;
  pet.hidden = cfg.enabled === false || recall('pip-hidden') === 'true';

  // The brief: three questions, then a WhatsApp message with the answers.
  const Q = [
    { q: 'What are you making?', o: ['Reels / Shorts', 'YouTube videos', 'Podcast clips', 'Ads / VSLs'] },
    { q: 'Nice. How many videos a month?', o: ['Just one', '2–5', '6–15', '15+'] },
    { q: 'Last one. Roughly what budget per month?', o: ['Under $200', '$200–500', '$500–1,000', '$1,000+'] }
  ];
  const LABEL = ['Video', 'Per month', 'Budget'];
  let answers = [];
  const waLink = text => { try { const u = new URL(data.whatsappUrl); u.searchParams.set('text', text); return u.href; } catch { return data.whatsappUrl; } };
  const chips = (list, kind) => `<div class="pq-chips">${list.map(([label, val]) => `<button type="button" class="pq-chip" data-${kind}="${esc(val)}">${esc(label)}</button>`).join('')}</div>`;
  const say = (text, html, step = '') => { copy.textContent = text; actions.innerHTML = html; stepEl.textContent = step; };
  const welcome = () => {
    answers = [];
    say(cfg.intro && !/Tiny legs/.test(cfg.intro) ? cfg.intro : 'Hey! I’m Pip. Looking for an editor? I can get you a price in 3 quick taps.',
      chips([['Get a price', 'quote'], ['Show me reels', 'see:short'], ['Show me YouTube work', 'see:long'], ['Show me podcasts', 'see:podcast']], 'go'));
  };
  const ask = i => say(Q[i].q, chips(Q[i].o.map(o => [o, o]), 'answer'), `${i + 1} / 3`);
  const summary = () => {
    const msg = `Hi Tanzib! I found you through your portfolio.\n${answers.map((a, i) => `${LABEL[i]}: ${a}`).join('\n')}\nCan you send me a price?`;
    say('Perfect. Here’s your brief. Send it and Tanzib replies with a price.',
      `<dl class="pq-brief">${answers.map((a, i) => `<div><dt>${LABEL[i]}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl>
       <a class="pq-cta pq-wa" href="${esc(waLink(msg))}" target="_blank" rel="noopener noreferrer">Send this to Tanzib on WhatsApp</a>
       <a class="pq-cta pq-call" data-book-call href="${esc(data.bookingUrl)}">Or book a 30-min call</a>`);
  };
  actions.addEventListener('click', e => {
    const go = e.target.closest('[data-go]'), ans = e.target.closest('[data-answer]');
    if (go) {
      const v = go.dataset.go;
      if (v === 'quote') return ask(0);
      open(false); window.selectPortfolioCategory?.(v.slice(4)); window.goToPortfolioSection?.('#work');
    } else if (ans) { answers.push(ans.dataset.answer); answers.length < 3 ? ask(answers.length) : summary(); }
    if (e.target.closest('.pq-cta')) open(false);
  });
  $('#pq-reset').addEventListener('click', welcome);

  // Panel placement: beside Pip, flipped to stay on screen. Phones get a bottom sheet.
  const place = () => {
    if (panel.hidden) return;
    if (innerWidth <= 640) { panel.style.cssText = ''; panel.classList.add('is-sheet'); return; }
    panel.classList.remove('is-sheet');
    const r = toggle.getBoundingClientRect(), w = panel.offsetWidth, h = panel.offsetHeight, m = 12;
    const left = Math.min(Math.max(m, r.left + r.width / 2 < innerWidth / 2 ? r.left : r.right - w), innerWidth - w - m);
    const top = r.top - h - 10 > m ? r.top - h - 10 : Math.min(r.bottom + 10, innerHeight - h - m);
    panel.style.left = `${left}px`; panel.style.top = `${Math.max(m, top)}px`;
  };
  const open = (on, keyboard = false) => {
    panel.hidden = !on; pet.classList.toggle('pet-open', on);
    toggle.setAttribute('aria-expanded', String(on));
    if (on) { window.setContactOpen?.(false); hint.hidden = true; store('pip-introduced', '1'); place(); if (keyboard) actions.querySelector('button,a')?.focus(); }
  };
  window.setPetOpen = open;

  // Drag: move past 6px and it's a drag, not a tap. Position is remembered.
  const clamp = (x, y) => [Math.min(Math.max(8, x), innerWidth - toggle.offsetWidth - 8), Math.min(Math.max(8, y), innerHeight - toggle.offsetHeight - 8)];
  const put = (x, y) => { [x, y] = clamp(x, y); pet.style.left = `${x}px`; pet.style.top = `${y}px`; pet.style.bottom = 'auto'; pet.style.right = 'auto'; };
  try { const saved = JSON.parse(recall('pip-pos') || 'null'); if (saved) put(saved[0] * innerWidth, saved[1] * innerHeight); } catch {}
  let drag = null, moved = false;
  toggle.addEventListener('pointerdown', e => { if (e.button) return; const r = toggle.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY }; moved = false; });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!moved) { moved = true; toggle.setPointerCapture?.(e.pointerId); pet.classList.add('is-dragging'); }
    put(e.clientX - drag.dx, e.clientY - drag.dy); place();
  });
  addEventListener('pointerup', () => {
    if (!drag) return; drag = null;
    if (moved) { pet.classList.remove('is-dragging'); const r = toggle.getBoundingClientRect(); store('pip-pos', JSON.stringify([r.left / innerWidth, r.top / innerHeight])); setTimeout(() => { moved = false; }, 0); }
  });
  toggle.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); return; } open(panel.hidden, e.detail === 0); });
  addEventListener('resize', () => { const r = toggle.getBoundingClientRect(); if (pet.style.top) put(r.left, r.top); place(); });

  $('#pet-close').addEventListener('click', () => { open(false); toggle.focus(); });
  $('#pet-hide').addEventListener('click', () => { open(false); pet.hidden = true; store('pip-hidden', 'true'); });
  $('#show-pip')?.addEventListener('click', () => { pet.hidden = false; store('pip-hidden'); welcome(); open(true); });
  $('#pet-dismiss').addEventListener('click', () => { hint.hidden = true; store('pip-introduced', '1'); });
  $('#pet-invite').addEventListener('click', () => { open(true); ask(0); });
  document.addEventListener('click', e => { if (!panel.hidden && !e.composedPath().includes(pet) && !e.target.closest('#show-pip')) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); toggle.focus(); } });

  // Eyes follow the pointer.
  let queued = false, last;
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced() || pet.hidden || drag) return;
    last = e; if (queued) return; queued = true;
    requestAnimationFrame(() => {
      queued = false; const r = toggle.getBoundingClientRect();
      const x = last.clientX - r.left - r.width / 2, y = last.clientY - r.top - r.height / 2;
      pet.style.setProperty('--look-x', `${Math.max(-4, Math.min(4, x / 90))}px`);
      pet.style.setProperty('--look-y', `${Math.max(-3, Math.min(3, y / 100))}px`);
    });
  }, { passive: true });

  welcome();
  // One small hint per visitor, never an automatic panel.
  if (cfg.autoHint !== false && !pet.hidden && recall('pip-introduced') !== '1') setTimeout(() => {
    if (panel.hidden && $('#social-menu').hidden && !document.querySelector('dialog[open]') && !pet.hidden) { hint.hidden = false; store('pip-introduced', '1'); }
  }, 7000);
})();
