(() => {
  'use strict';
  const data = window.PORTFOLIO;
  const launcher = document.querySelector('#contact-launcher');
  const toggle = document.querySelector('#social-toggle');
  const menu = document.querySelector('#social-menu');
  const whatsappUrl = data.whatsappUrl;
  const brandIcon = '<span class="social-logo whatsapp-logo" aria-hidden="true"></span>';

  menu.querySelectorAll('[data-social]').forEach(link => {
    const url = data[`${link.dataset.social}Url`];
    if (url && new URL(url).protocol === 'https:') link.href = url;
  });

  // Every existing booking action gets a direct, user-supplied WhatsApp alternative.
  document.querySelectorAll('[data-book-call]').forEach(link => {
    if (link.closest('#social-menu, #pet-panel') || link.matches('.call-disc')) return;
    const pair = document.createElement('span');
    pair.className = 'booking-options';
    if (link.classList.contains('header-cta')) pair.classList.add('header-booking-options');
    link.before(pair); pair.append(link);
    const whatsapp = document.createElement('a');
    whatsapp.className = 'whatsapp-alternative';
    whatsapp.href = whatsappUrl;
    whatsapp.target = '_blank'; whatsapp.rel = 'noopener noreferrer';
    whatsapp.setAttribute('aria-label', 'Chat on WhatsApp (opens in a new tab)');
    whatsapp.innerHTML = `<span class="contact-or" aria-hidden="true">or</span>${brandIcon}<span>WhatsApp</span>`;
    whatsapp.querySelector('span:last-child').textContent = data.labels?.whatsapp || 'WhatsApp';
    pair.append(whatsapp);
  });

  const setOpen = (open, keyboard = false) => {
    menu.hidden = !open;
    launcher.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close contact options' : 'Open contact options');
    if (open && keyboard) menu.querySelector('a').focus();
    if (open) window.setPetOpen?.(false);
  };
  window.setContactOpen = setOpen;
  toggle.addEventListener('click', event => setOpen(menu.hidden, event.detail === 0));
  document.addEventListener('click', event => {
    if (!menu.hidden && !launcher.contains(event.target)) setOpen(false);
    // Close the launcher before Calendly takes focus; the dialog keeps its own focus handling.
    if (event.target.closest('#social-menu [data-book-call]')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { setOpen(false); toggle.focus(); }
  });
})();
