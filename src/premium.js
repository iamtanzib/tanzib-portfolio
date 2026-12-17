/* Booking dialog (Calendly) and the local clock. */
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
  let bookingFocus, scriptPromise, widgetLoaded = false;
  const loadWidget = () => {
    if (window.Calendly) return Promise.resolve();
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.src = 'https://assets.calendly.com/assets/external/widget.js';
      script.onload = resolve;
      script.onerror = () => {scriptPromise = null; script.remove(); reject(new Error('Unable to load Calendly'));};
      document.head.append(script);
    });
    return scriptPromise;
  };
  let initPromise;
  const prepareBooking = () => {
    if (widgetLoaded) return Promise.resolve();
    if (initPromise) return initPromise;
    initPromise = loadWidget().then(() => {
      const mount = $('#calendly-embed'); mount.replaceChildren();
      const url = new URL(bookingUrl);
      url.searchParams.set('primary_color','6832ef');
      url.searchParams.set('text_color','202024');
      url.searchParams.set('background_color','ffffff');
      url.searchParams.set('hide_event_type_details','1');
      window.Calendly.initInlineWidget({url:url.href,parentElement:mount,resize:false});
      const frame = mount.querySelector('iframe');
      frame?.setAttribute('title','Choose a time for your call with Tanzib');
      const loading = document.createElement('p');
      loading.className = 'calendar-status'; loading.textContent = 'Finding your next creative moment…';
      mount.append(loading);
      frame?.addEventListener('load',()=>loading.remove(),{once:true});
      widgetLoaded = true;
    }).catch(() => {
      initPromise = null;
      $('#calendly-embed').innerHTML='<div class="booking-error"><h3>Your calendar is one click away.</h3><p>The embedded calendar couldn’t load. Use “Open Calendly” below to choose your time.</p><button class="button" id="retry-booking">Try again</button></div>';
      $('#retry-booking').addEventListener('click',prepareBooking);
    });
    return initPromise;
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
  if(window.PORTFOLIO.booking?.preload !== false){
    if ('requestIdleCallback' in window) requestIdleCallback(prepareBooking,{timeout:1200});
    else setTimeout(prepareBooking,600);
  }
  document.addEventListener('pointerover', e => {if(e.target.closest('[data-book-call]')) prepareBooking();},{passive:true});
  document.addEventListener('focusin', e => {if(e.target.closest('[data-book-call]')) prepareBooking();});
  document.querySelectorAll('a[href="#contact"], [data-book-call]').forEach(a=>{
    a.href=bookingUrl; a.dataset.bookCall='';
    if(a.classList.contains('header-cta')) a.innerHTML=`${esc(window.PORTFOLIO.labels?.call || 'Book a call')} ${arrow}`;
  });
  document.addEventListener('click', event=>{
    const link=event.target.closest('[data-book-call]');
    if(link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey){event.preventDefault();openBooking();}
    const pause=event.target.closest('.demo-pause');
    if(pause){const player=pause.closest('.demo-player');const paused=player.classList.toggle('demo-paused');pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Resume preview':'Pause preview';}
  });
  $('#close-booking').addEventListener('click',()=>booking.close());
  booking.addEventListener('click',e=>{if(e.target===booking){const r=booking.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)booking.close();}});
  booking.addEventListener('close',()=>{booking.inert=true;document.body.style.overflow='';bookingFocus?.focus({preventScroll:true});});
  $('#booking-external').href=bookingUrl;

  const clock = () => {
    const time = new Intl.DateTimeFormat('en-GB',{timeZone:window.PORTFOLIO.booking?.timezone || 'Asia/Dhaka',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date());
    $('#dhaka-clock').textContent=`${time} in Bangladesh · Working worldwide`;
  };
  clock(); setInterval(clock,60000);

})();
