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
  const categoryNames = { short: 'Reels & shorts', long: 'YouTube edits', motion: 'Motion graphics', graphics: 'Thumbnails' };
  const colors = ['violet', 'orange', 'green', 'blue', 'rose'];
  const money = value => new Intl.NumberFormat('en-US',{style:'currency',currency:data.pricing.currency||'USD',maximumFractionDigits:0}).format(value);
  document.documentElement.classList.add('js');
  $$('svg.icon').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
  $$('.stepper input').forEach(input => { input.name = input.id; input.autocomplete = 'off'; });
  $$('[data-name]').forEach(el => el.textContent = data.name);
  $('#intro-copy').textContent = data.intro;
  document.title = data.seo?.title || `${data.name} — Independent Video Editor`;
  $('#year').textContent = new Date().getFullYear();
  $$('.email-link').forEach(link => link.href = `mailto:${data.email}`);
  $$('.email-text').forEach(el => el.textContent = data.email);
  if (data.showreelPoster && safeUrl(data.showreelPoster)) {
    const reel = $('.hero-reel');
    const img = document.createElement('img'); img.className = 'slot-poster'; img.src = safeUrl(data.showreelPoster); img.alt = '';
    reel.prepend(img); $('#hero-motion').hidden = true;
    $('.reel-bottom>span').textContent = 'Watch my showreel';
  }
  if (data.showreelUrl && /\.(mp4|webm)(\?|$)/i.test(data.showreelUrl) && safeUrl(data.showreelUrl)) {
    const video = document.createElement('video');
    video.className = 'hero-video'; video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'metadata';
    video.src = safeUrl(data.showreelUrl); if (data.showreelPoster) video.poster = safeUrl(data.showreelPoster);
    $('.hero-reel').prepend(video); $('#hero-motion').hidden = true;
    $('.reel-bottom>span').textContent = 'Watch my showreel';
  }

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

  const requestedCategory = new URL(location.href).searchParams.get('work');
  let currentCategory = Object.hasOwn(categoryNames, requestedCategory) || requestedCategory === 'all' ? requestedCategory : (document.documentElement.dataset.view === 'work' ? 'all' : 'short');
  const renderProjects = () => {
    window.tzMedia?.stop();
    const projects = currentCategory === 'all' ? data.projects.filter(p=>p.visible!==false) : data.projects.filter(project => project.category === currentCategory && project.visible!==false);
    $('#work-label').innerHTML = `${escape(categoryNames[currentCategory] || 'All work')} <span>${projects.length} ${projects.length === 1 ? 'sample project' : 'sample projects'}</span>`;
    $$('.category-card').forEach(button => {
      const selected = button.dataset.category === currentCategory;
      button.classList.toggle('is-selected', selected); button.setAttribute('aria-pressed', String(selected));
    });
    $('#show-all-work').hidden = document.documentElement.dataset.view === 'work';
    $('#project-grid').classList.toggle('wide-grid', currentCategory !== 'short');
    $('#project-grid').innerHTML = projects.map((project, index) => {
      const color = colors.includes(project.color) ? project.color : 'violet';
      const isWide = project.category !== 'short';
      const poster = safeUrl(project.poster);
      const direct = /\.(mp4|webm)(\?|$)/i.test(project.videoUrl || '');
      const art = direct || !window.tanzibScene ? '' : window.tanzibScene(project.scene || 'kinetic');
      const tag = project.videoUrl ? 'Watch the edit' : (data.appearance?.showSamples === false ? 'Preview' : 'Sample preview');
      const label = project.category === 'graphics' && !project.videoUrl ? `View ${project.title}` : `Play ${project.title}`;
      return `<article style="--card-index:${index}" class="project-card ${isWide ? 'wide' : ''}"><div class="media-slot ${color}${direct ? ' has-video' : ''}" data-project="${escape(project.id)}">${poster ? `<img class="slot-poster" src="${escape(poster)}" alt="" loading="lazy">` : art}<span class="preview-tag">${tag}</span><span class="slot-meta">${escape(project.type)}<b>${escape(project.duration)}</b></span><button class="slot-hit" type="button" aria-label="${escape(label)}"><span class="slot-play">${icon(project.category === 'graphics' && !project.videoUrl ? 'diagonal' : 'play')}</span></button></div><div class="project-info"><div><h3>${escape(project.title)}</h3><p>${escape(project.type)}</p></div><span class="project-time">${escape(project.duration)}</span></div></article>`;
    }).join('') || '<p>No projects in this category yet.</p>';
    window.prepareVideoCards?.();
  };
  const selectCategory = category => {
    currentCategory = category;
    const url = new URL(location.href); url.searchParams.set('work', category);
    history.replaceState(history.state, '', url);
    renderProjects();
  };
  $$('.category-card').forEach(button => button.addEventListener('click', () => selectCategory(button.dataset.category)));
  window.selectPortfolioCategory = selectCategory;
  renderProjects();

  const dialog = $('#video-dialog');
  let lastFocus;
  const openMedia = (project, isReel = false) => {
    lastFocus = document.activeElement;
    $('#video-dialog-title').textContent = project.title;
    $('#video-dialog-kind').textContent = isReel ? `${data.name}'s showreel` : project.type;
    const content = $('#video-content'); content.replaceChildren();
    const url = safeUrl(project.videoUrl);
    const poster = safeUrl(project.poster);
    if (!url && project.category === 'graphics' && poster) {
      const img = new Image(); img.src = poster; img.alt = project.title; img.className = 'dialog-image'; content.append(img);
      $('#video-dialog-caption').textContent = project.type;
    } else if (!url) {
      content.innerHTML = `<div class="demo-player ${isReel ? 'reel-demo' : ''}">${window.tanzibScene(project.scene || 'kinetic')}<span class="demo-player-label">Original motion demo · Video slot</span><button class="demo-pause" aria-pressed="false">Pause preview</button><span class="demo-player-progress"><i></i></span></div>`;
      $('#video-dialog-caption').textContent = 'Animated sample preview. Tanzib’s own video will replace this demo.';
    } else {
      const parsed = new URL(url);
      let embed = '';
      if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(parsed.hostname)) {
        const id = parsed.hostname === 'youtu.be' ? parsed.pathname.slice(1) : parsed.searchParams.get('v') || parsed.pathname.split('/').filter(Boolean).at(-1);
        if (/^[A-Za-z0-9_-]{11}$/.test(id || '')) embed = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      } else if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(parsed.hostname)) {
        const id = parsed.pathname.split('/').filter(Boolean).find(segment => /^\d+$/.test(segment));
        if (id) embed = `https://player.vimeo.com/video/${id}?autoplay=1`;
      }
      if (embed) {
        const frame = document.createElement('iframe'); frame.src = embed; frame.title = project.title; frame.allow = 'autoplay; fullscreen; picture-in-picture'; frame.allowFullscreen = true; content.append(frame);
      } else {
        const video = document.createElement('video'); video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.src = url; if (poster) video.poster = poster;
        content.append(video);
        video.addEventListener('error', () => { $('#video-dialog-caption').textContent = 'This video could not load. Check the video link or try again later.'; });
      }
      $('#video-dialog-caption').textContent = `${project.type || 'Showreel'}${project.duration ? ` · ${project.duration}` : ''}`;
    }
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    const video = $('video', content); if (video) video.play().catch(() => {});
  };
  // Videos play inline where they sit; only still thumbnails open the viewer.
  const heroReel = $('[data-open-reel]');
  if (!data.showreelUrl) { $('.hero-play strong').textContent = 'Watch the work'; $('.hero-play small').textContent = 'Reels, YouTube and motion edits'; }
  $('.hero-play').addEventListener('click', () => {
    if (!data.showreelUrl) return window.goToPortfolioSection ? window.goToPortfolioSection('#work') : $('#work').scrollIntoView({ behavior: 'smooth' });
    window.tzMedia.toggle(heroReel, { title: 'Showreel', videoUrl: data.showreelUrl, poster: data.showreelPoster, duration: '' });
  });
  $('#project-grid').addEventListener('click', event => {
    const hit = event.target.closest('.slot-hit'); if (!hit) return;
    const slot = hit.closest('[data-project]');
    const project = data.projects.find(project => project.id === slot.dataset.project); if (!project) return;
    if (!project.videoUrl && project.category === 'graphics' && safeUrl(project.poster)) { window.tzMedia.stop(); openMedia(project); return; }
    window.tzMedia.toggle(slot, project);
  });
  $('#video-dialog .dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => { const video = $('video', dialog); if (video) video.pause(); $('#video-content').replaceChildren(); document.body.style.overflow = ''; if (lastFocus?.isConnected) lastFocus.focus(); });

  let shortRate = data.pricing.short;
  $('#short-price').textContent = shortRate;
  $('#long-price').textContent = data.pricing.long;
  $('#thumbnail-price').textContent = data.pricing.thumbnail;
  $('#calc-long-rate').textContent = `${money(data.pricing.long)} per finished minute`;
  $('#calc-thumbnail-rate').textContent = `${money(data.pricing.thumbnail)} per design`;
  const count = id => {
    const input = $(id); let value = Math.trunc(Number(input.value));
    if (!Number.isFinite(value)) value = 0;
    value = Math.min(Number(input.max), Math.max(0, value)); input.value = value; return value;
  };
  const updateTotal = () => {
    const total = count('#short-count') * shortRate + count('#long-count') * data.pricing.long + count('#thumb-count') * data.pricing.thumbnail;
    $('#bundle-total').textContent = new Intl.NumberFormat('en-US', { style: 'currency', currency: data.pricing.currency || 'USD', maximumFractionDigits: 0 }).format(total);
    $('#calc-short-rate').textContent = `${money(shortRate)} per video`;
  };
  $$('[data-step]').forEach(button => button.addEventListener('click', () => { const input = $(`#${button.dataset.step}`); input.value = Number(input.value || 0) + Number(button.dataset.delta); updateTotal(); }));
  $$('.stepper input').forEach(input => input.addEventListener('input', updateTotal));
  $$('[data-tier]').forEach(button => button.addEventListener('click', () => {
    shortRate = Number(button.dataset.rate);
    $('#short-price').textContent = shortRate;
    $('#short-description').textContent = `${button.dataset.tier} edit`;
    $$('[data-tier]').forEach(other => { other.classList.toggle('active', other === button); other.setAttribute('aria-pressed', String(other === button)); });
    updateTotal();
  }));
  updateTotal();


  let toastTimer;
  const toast = message => { const element = $('#toast'); element.textContent = message; element.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('visible'), 3500); };
  $('.copy-email')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(data.email); toast('Email copied.'); } catch { toast(`Email: ${data.email}`); }
  });
})();
