(() => {
  'use strict';
  const data = window.PORTFOLIO;
  if (!data) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = value => {
    if (!value) return '';
    try { const url = new URL(value, location.href); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
  };
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
  document.documentElement.classList.add('js');
  $$('svg.icon').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
  $$('[data-name]').forEach(el => el.textContent = data.name);
  $('#intro-copy').textContent = data.intro;
  document.title = data.seo?.title || `${data.name} — Independent Video Editor`;
  $('#year').textContent = new Date().getFullYear();
  $$('.email-link').forEach(link => link.href = `mailto:${data.email}`);
  $$('.email-text').forEach(el => el.textContent = data.email);

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  try { userPaused = localStorage.getItem('tanzib-motion-paused') === 'true'; } catch {}
  let paused = false;
  const setMotion = () => {
    paused = motionPreference.matches || userPaused || data.appearance?.motion === false;
    document.documentElement.classList.toggle('motion-paused', paused);
    const button = $('#motion-toggle');
    button.setAttribute('aria-pressed', String(paused));
    button.innerHTML = `${icon(paused ? 'play' : 'pause')}<span>${motionPreference.matches ? 'Reduced motion on' : paused ? 'Resume animations' : 'Pause animations'}</span>`;
    button.disabled = motionPreference.matches || data.appearance?.motion === false;
    if (paused) $$('.tilt').forEach(el => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
    $$('.hero-video,.card-video').forEach(video => {
      if (paused) video.pause();
      else if (video.matches('.hero-video') && !video.closest('.offscreen')) video.play().catch(() => {});
    });
  };
  setMotion();
  motionPreference.addEventListener('change', setMotion);
  $('#motion-toggle').addEventListener('click', () => { userPaused = !userPaused; try { localStorage.setItem('tanzib-motion-paused', String(userPaused)); } catch {} setMotion(); });

  const tilt = element => {
    element.addEventListener('pointermove', event => {
      if (paused || event.pointerType !== 'mouse') return;
      const rect = element.getBoundingClientRect();
      element.style.setProperty('--rx', `${-((event.clientY - rect.top) / rect.height - .5) * 5}deg`);
      element.style.setProperty('--ry', `${((event.clientX - rect.left) / rect.width - .5) * 5}deg`);
    });
    element.addEventListener('pointerleave', () => { element.style.setProperty('--rx', '0deg'); element.style.setProperty('--ry', '0deg'); });
  };
  $$('.tilt').forEach(tilt);
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); }
    }), { threshold: .08 });
    $$('.reveal').forEach(element => revealObserver.observe(element));
    const sceneObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      entry.target.classList.toggle('offscreen', !entry.isIntersecting);
      const video = $('.hero-video', entry.target);
      if (video) { if (entry.isIntersecting && !paused) video.play().catch(() => {}); else video.pause(); }
    }));
    $$('.motion-scene').forEach(element => sceneObserver.observe(element));
  } else { $$('.reveal').forEach(element => element.classList.add('is-visible')); }

  const menu = $('#mobile-menu'), menuToggle = $('.menu-toggle');
  const closeMenu = () => { menu.hidden = true; menuToggle.setAttribute('aria-expanded', 'false'); menuToggle.setAttribute('aria-label', 'Open menu'); };
  menuToggle.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    menuToggle.setAttribute('aria-expanded', String(!menu.hidden)); menuToggle.setAttribute('aria-label', menu.hidden ? 'Open menu' : 'Close menu');
  });
  $$('a', menu).forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { closeMenu(); menuToggle.focus(); } });
  document.addEventListener('click', event => { if (!menu.hidden && !event.target.closest('.site-header')) closeMenu(); });



  let toastTimer;
  const toast = message => { const element = $('#toast'); element.textContent = message; element.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('visible'), 3500); };
  $('.copy-email')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(data.email); toast('Email copied.'); } catch { toast(`Email: ${data.email}`); }
  });
})();
