/* Booking dialog (Calendly). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arrow = '<svg class="icon" aria-hidden="true"><use href="#diagonal"/></svg>';

  // Prewarm one persistent calendar after the first paint; reuse it for every booking action.
  const booking = $('#booking-dialog');
  const bookingUrl = window.PORTFOLIO.bookingUrl;
  const sizeCalendar = () => {
    const height = $('#calendly-embed').clientHeight;
    booking.style.setProperty('--calendar-scale', String(Math.max(.8, Math.min(1, height / 700))));
  };
  new ResizeObserver(sizeCalendar).observe($('#calendly-embed'));
  // Calendly's inline embed is just an iframe: build it directly instead of loading widget.js first (one less round trip).
  let bookingFocus, ready = false;
  const prepareBooking = () => {
    if (ready) return; ready = true;
    const mount = $('#calendly-embed'), url = new URL(bookingUrl);
    for (const [k, v] of Object.entries({ embed_domain: location.host, embed_type: 'Inline', primary_color: '1f6fff', text_color: '202024', background_color: 'ffffff', hide_event_type_details: '1', hide_gdpr_banner: '1' })) url.searchParams.set(k, v);
    const frame = document.createElement('iframe');
    Object.assign(frame, { src: url.href, title: 'Choose a time for your call with Tanzib', width: '100%', height: '100%' });
    frame.setAttribute('frameborder', '0'); frame.allow = 'payment';
    const loading = document.createElement('p'); loading.className = 'calendar-status'; loading.textContent = 'Loading the calendar…';
    frame.addEventListener('load', () => loading.remove(), { once: true });
    frame.addEventListener('error', () => { ready = false; mount.innerHTML = '<div class="booking-error"><h3>The calendar didn’t load.</h3><p>Use the Calendly link below to pick a time instead.</p></div>'; }, { once: true });
    mount.replaceChildren(frame, loading);
  };
  const openBooking = () => {
    if (booking.open) return;
    bookingFocus = document.activeElement;
    if (bookingFocus?.closest('#social-menu')) bookingFocus = $('#social-toggle');
    if (bookingFocus?.closest('#pet-panel')) bookingFocus = $('#pet-toggle');
    booking.inert = false;
    booking.showModal(); document.body.style.overflow='hidden';
    sizeCalendar();
    $('#close-booking').focus({preventScroll:true});
    prepareBooking();
  };
  // Load the calendar in the background once the page has settled, so it's usually ready before the tap.
  // Skipped for visitors on data saver or 2G; they still get it on their first touch of a booking button.
  const slow = navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  const idle = cb => 'requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 500);
  if (!slow) addEventListener('load', () => setTimeout(() => idle(prepareBooking), window.PORTFOLIO.booking?.preload ? 0 : 3500), { once: true });
  for (const type of ['pointerover', 'pointerdown', 'touchstart']) document.addEventListener(type, e => { if (e.target.closest?.('[data-book-call]')) prepareBooking(); }, { passive: true });
  document.addEventListener('focusin', e => {if(e.target.closest('[data-book-call]')) prepareBooking();});
  document.querySelectorAll('a[href="#contact"], [data-book-call]').forEach(a=>{
    a.href=bookingUrl; a.dataset.bookCall='';
    if(a.classList.contains('header-cta')) a.innerHTML=`${esc(window.PORTFOLIO.labels?.call || 'Book a call')} ${arrow}`;
  });
  document.addEventListener('click', event=>{
    const link=event.target.closest('[data-book-call]');
    if(link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey){event.preventDefault();openBooking();}
  });
  $('#close-booking').addEventListener('click',()=>booking.close());
  booking.addEventListener('click',e=>{if(e.target===booking){const r=booking.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)booking.close();}});
  booking.addEventListener('close',()=>{booking.inert=true;document.body.style.overflow='';bookingFocus?.focus({preventScroll:true});});
  $('#booking-external').href=bookingUrl;


})();
