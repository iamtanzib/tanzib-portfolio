/* Original animated demo artwork. Replace videoUrl/poster in content.js with your work. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arrow = '<svg class="icon" aria-hidden="true"><use href="#diagonal"/></svg>';
  const scenes = {
    editorial: `<span class="scene scene-editorial" aria-hidden="true"><span class="scene-fine">An exercise in feeling.</span><span class="editorial-title">THE<br><em>GOOD</em><br>PART.</span><span class="editorial-disc"><i></i><i></i><i></i><i></i><i></i></span><span class="editorial-line">Sound on. World off.</span><span class="scene-stamp">T / 26</span></span>`,
    kinetic: `<span class="scene scene-kinetic" aria-hidden="true"><span class="scene-fine">Motion with intention.</span><span class="kinetic-bloom"><img src="assets/bloom.svg" width="250" height="250" alt=""></span><span class="kinetic-type"><span>MAKE</span><span>IT</span><span>MOVE.</span></span><span class="kinetic-tape">a little creative energy ↗</span><span class="scene-stamp">T / 26</span></span>`,
    caption: `<span class="scene scene-caption" aria-hidden="true"><span class="scene-fine">Hook them in. Keep them here.</span><span class="caption-landscape"><i></i><i></i><i></i><b></b></span><span class="caption-type">THIS IS<br>YOUR <em>MOMENT.</em></span><span class="caption-wave">${Array.from({length:24},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</span><span class="scene-stamp">T / 26</span></span>`,
    product: `<span class="scene scene-product" aria-hidden="true"><span class="scene-fine">A little more flavour.</span><span class="product-type">MAKE<br>WAVES.</span><span class="product-rings"><i></i><i></i><i></i></span><span class="product-can"><span class="can-top"></span><span class="can-label">FIZZ<span>GOOD<br>ENERGY.</span><small>sparkling creativity</small></span></span><span class="product-sticker">100%<br>good stuff</span><span class="scene-stamp">T / 26</span></span>`
  };
  window.tanzibScene = name => scenes[name] || scenes.kinetic;
  const hero = $('#hero-motion');
  hero.innerHTML = ['kinetic','editorial','product'].map((name,i)=>`<span class="hero-scene hero-scene-${i}">${scenes[name]}</span>`).join('');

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

  // Reviews are drawn as the apps they arrived in: header, bubbles and composer, plus a caption with the client's role.
  const avatarColor={violet:'#7c5cff',orange:'#ef7d32',green:'#1f9d55',blue:'#3a78d8',rose:'#df4f78'};
  const editorPhoto='assets/clients/tanzib.jpg';
  const clock24=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||'');return m?+m[1]*60+ +m[2]:null;};
  const fmt24=v=>`${String(Math.floor(v/60)%24).padStart(2,'0')}:${String(v%60).padStart(2,'0')}`;
  const shift=(t,d)=>{const v=clock24(t);return v===null?(t||''):fmt24((v+d+1440)%1440);};
  const ampm=t=>{const v=clock24(t);if(v===null)return t||'';const h=Math.floor(v/60);return `${h%12||12}:${String(v%60).padStart(2,'0')} ${h<12?'AM':'PM'}`;};
  const safeImg=v=>{if(!v)return '';if(/^(assets\/|\/media\/)/.test(v))return v;try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch{return '';}};
  const use=(id,cls='')=>`<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const face=(m,c,cls='')=>{const photo=safeImg(m.avatar);return photo?`<span class="cav ${cls}"><img src="${esc(photo)}" alt="" width="72" height="72" loading="lazy" decoding="async"></span>`:`<span class="cav ${cls}" style="--c:${c}">${esc(m.initials||String(m.name||'?')[0])}</span>`;};
  const me=cls=>`<span class="cav ${cls}"><img src="${editorPhoto}" alt="" width="72" height="72" loading="lazy" decoding="async"></span>`;
  const chat=(m,i,clone=false)=>{
    const kind=String(m.platform||'').toLowerCase(),name=esc(m.name),text=esc(m.text),time=esc(m.time||''),c=avatarColor[m.color]||avatarColor.violet,role=esc(m.role||'');
    const file=`Final_cut_v${i%3+2}.mp4`;
    const cap=app=>`<figcaption class="rv-cap"><b>${name}</b>${role?`<span>${role}</span>`:''}<em>${app}</em></figcaption>`;
    const open=`<figure class="rv"${clone?' aria-hidden="true"':''}>`;
    if(kind==='whatsapp')return `${open}<div class="wa wa-light"><div class="wa-top">${use('i-back','wa-i')}${face(m,c,'wa-av')}<span class="wa-who"><b>${name}</b><small>online</small></span><span class="wa-icons">${use('i-video','wa-i')}${use('i-call','wa-i')}${use('i-dots','wa-i')}</span></div><div class="wa-chat"><span class="wa-date">Today</span><div class="wa-b wa-out wa-tail"><span class="wa-doc"><span class="wa-doc-ic">MP4</span><span class="wa-doc-txt"><b>${file}</b><small>48 MB • MP4</small></span></span><span class="wa-meta">${shift(time,-6)} ${use('i-ticks','wa-ticks')}</span></div><div class="wa-b wa-in wa-tail">${text}<span class="wa-meta">${time}</span></div></div><div class="wa-bar"><span class="wa-input">${use('i-emoji','wa-i')}<span>Message</span>${use('i-clip','wa-i')}${use('i-cam','wa-i')}</span><span class="wa-mic">${use('i-mic')}</span></div></div>${cap('WhatsApp')}</figure>`;
    if(kind==='slack')return `${open}<div class="sl"><div class="sl-top"><b><span>#</span> client-feedback</b><span class="sl-members">${me('sl-mini')}${face(m,c,'sl-mini')}<i>3</i></span></div><div class="sl-day"><span>Today</span></div><div class="sl-msg">${face(m,c,'sl-av')}<div class="sl-body"><p class="sl-name"><b>${name}</b><time>${ampm(time)}</time></p><p class="sl-text">${text}</p><div class="sl-reacts"><span class="on">🔥 <b>3</b></span><span>🙌 <b>2</b></span><span class="sl-add">${use('i-emoji')}</span></div><p class="sl-thread">${me('sl-mini')}<b>2 replies</b><span>Last reply today at ${ampm(shift(time,9))}</span></p></div></div><div class="sl-composer"><span class="sl-ph">Message #client-feedback</span><span class="sl-tools"><span>${use('i-plus')}<i>Aa</i>${use('i-emoji')}${use('i-at')}</span><span class="sl-send">${use('i-send')}</span></span></div></div>${cap('Slack')}</figure>`;
    if(kind==='discord')return `${open}<div class="dc"><div class="dc-top"><b><span>#</span> feedback</b></div><div class="dc-msg">${face(m,c,'dc-av')}<div><p class="dc-name"><b style="color:${c}">${name}</b><time>Today at ${ampm(time)}</time></p><p class="dc-text">${text}</p><div class="dc-reacts"><span class="on">🔥 <b>2</b></span><span>💯 <b>1</b></span></div></div></div><div class="dc-bar">Message #feedback</div></div>${cap('Discord')}</figure>`;
    return `${open}<div class="ig"><div class="ig-top">${use('i-back','ig-i')}<span class="ig-ring">${face(m,c,'ig-av')}</span><span class="ig-who"><b>${name}</b><small>Active now</small></span><span class="ig-icons">${use('i-call','ig-i')}${use('i-video','ig-i')}</span></div><div class="ig-chat"><span class="ig-time">Today ${time}</span><div class="ig-b ig-out">Final cut is in your inbox 🎬</div><div class="ig-row">${face(m,c,'ig-mini')}<div class="ig-b ig-in">${text}<span class="ig-react">❤️</span></div></div><span class="ig-seen">Seen</span></div><div class="ig-bar"><span class="ig-camb">${use('i-cam')}</span><span class="ig-ph">Message...</span><span class="ig-tools">${use('i-mic','ig-i')}${use('i-image','ig-i')}${use('i-sticker','ig-i')}</span></div></div>${cap('Instagram')}</figure>`;
  };
  const samples=window.PORTFOLIO.testimonials;
  const lead=samples.find(m=>safeImg(m.avatar)&&m.text);
  if(lead){
    const proof=document.querySelector('.hero-proof');
    proof.querySelector('p').textContent=`“${lead.text}”`;
    proof.querySelector('p').removeAttribute('data-cms-text');
    proof.querySelector(':scope>div').innerHTML=`<img class="proof-photo" src="${esc(safeImg(lead.avatar))}" alt="" width="64" height="64"><strong>${esc(lead.name)}</strong><span class="proof-role">${esc(lead.role||'Client')}</span>`;
    proof.classList.add('is-real');
  }
  const apps=[...new Set(samples.map(m=>m.platform).filter(Boolean))];
  const appsLabel=document.querySelector('.review-controls>span');
  if(appsLabel&&apps.length)appsLabel.textContent=apps.length>1?`${apps.slice(0,-1).join(', ')} & ${apps.at(-1)}`:apps[0];
  if(samples.length<9){
    // Few reviews: a 3D deck (studio.js drives it), each card once.
    $('#review-wall').classList.add('is-deck');
    $('#message-track').innerHTML=`<div class="rv-deck" tabindex="0" aria-roledescription="carousel" aria-label="Client reviews"><div class="rv-stage">${samples.map((m,i)=>chat(m,i,false)).join('')}</div><div class="rv-nav"><button class="rv-prev" type="button" aria-label="Previous review"><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button><span class="rv-count">01 / 0${samples.length}</span><span class="rv-bar" aria-hidden="true"><i></i></span><button class="rv-next" type="button" aria-label="Next review"><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button></div></div>`;
  } else $('#message-track').innerHTML=Array.from({length:3},(_,lane)=>{
    // Few reviews: every lane gets the full list in a different order, so no lane repeats one card on screen.
    const list=samples.length<9?samples.map((_,i)=>samples[(i+lane*2)%samples.length]):samples.filter((_,i)=>i%3===lane);
    return `<div class="review-lane"><div class="review-lane-track">${[false,true].map(clone=>`<div class="review-group"${clone?' aria-hidden="true"':''}>${list.map((m,i)=>chat(m,samples.indexOf(m)+lane,clone)).join('')}</div>`).join('')}</div></div>`;
  }).join('');
  $('#reviews-pause').addEventListener('click',()=>{
    const paused=$('#review-wall').classList.toggle('wall-paused');
    $('#reviews-pause').setAttribute('aria-pressed',String(paused));
    $('#reviews-pause').innerHTML=`${paused?'Play':'Pause'} <svg class="icon" aria-hidden="true"><use href="#${paused?'play':'pause'}"/></svg>`;
  });

  // Inline player: every preview plays where it sits, and starting one stops the one before.
  const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
  const seconds=d=>{const [m,s]=String(d||'').split(':').map(Number);return Number.isFinite(m)&&Number.isFinite(s)&&m*60+s>0?m*60+s:30;};
  const safe=v=>{try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};
  const embedOf=url=>{
    const u=new URL(url);
    if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).at(-1);if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;}
    if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(u.hostname)){const id=u.pathname.split('/').filter(Boolean).find(x=>/^\d+$/.test(x));if(id)return `https://player.vimeo.com/video/${id}?autoplay=1`;}
    return '';
  };
  const svg=n=>`<svg class="icon" aria-hidden="true"><use href="#${n}"/></svg>`;
  const quietMode=()=>document.documentElement.classList.contains('motion-paused');
  let active=null,dragging=false;
  const controls=kind=>`<div class="tz-bar"><button class="tz-btn tz-toggle" type="button" aria-label="Pause">${svg('pause')}</button><span class="tz-track"><i class="tz-fill"></i><input class="tz-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"></span><span class="tz-time">0:00</span>${kind==='direct'?`<button class="tz-btn tz-mute" type="button" aria-label="Mute">${svg('sound')}</button><button class="tz-btn tz-full" type="button" aria-label="Full screen">${svg('expand')}</button>`:''}</div>`;
  const sync=()=>{
    if(!active||active.kind==='embed')return;
    const t=active.kind==='direct'?active.video.currentTime:active.t,d=active.kind==='direct'?(active.video.duration||0):active.d;
    const f=d?Math.min(1,t/d):0;
    active.slot.style.setProperty('--tz-p',f.toFixed(4));
    const seek=active.slot.querySelector('.tz-seek');if(seek&&!dragging)seek.value=Math.round(f*1000);
    const time=active.slot.querySelector('.tz-time');if(time)time.textContent=`${fmt(t)} / ${fmt(d)}`;
  };
  const setPaused=paused=>{
    if(!active)return;
    active.slot.classList.toggle('is-paused',paused);
    if(active.kind==='direct'){if(paused)active.video.pause();else active.video.play().catch(()=>{});}
    const b=active.slot.querySelector('.tz-toggle');if(b){b.innerHTML=svg(paused?'play':'pause');b.setAttribute('aria-label',paused?'Play':'Pause');}
  };
  const watcher=new IntersectionObserver(entries=>entries.forEach(e=>{if(active&&e.target===active.slot&&e.intersectionRatio<.25&&!active.slot.classList.contains('is-paused'))setPaused(true);}),{threshold:[0,.25]});
  const stop=()=>{
    if(!active)return;
    const {slot,kind,video}=active;
    clearInterval(active.timer);watcher.unobserve(slot);
    if(kind==='direct'){video.pause();video.muted=true;video.loop=true;video.removeEventListener('timeupdate',sync);if(active.created)video.remove();else if(slot.matches('.hero-reel')&&!quietMode())video.play().catch(()=>{});}
    slot.querySelector('.tz-embed')?.remove();slot.querySelector('.tz-bar')?.remove();
    slot.classList.remove('is-playing','is-paused');slot.style.removeProperty('--tz-p');
    active=null;
  };
  const play=(slot,media)=>{
    stop();
    const url=safe(media.videoUrl),embed=url&&!/\.(mp4|webm|mov)(\?|#|$)/i.test(url)?embedOf(url):'';
    const kind=!url?'scene':embed?'embed':'direct';
    active={slot,kind,media};
    slot.classList.add('is-playing');
    slot.insertAdjacentHTML('beforeend',kind==='embed'?`<div class="tz-bar tz-bar-min"><button class="tz-btn tz-close" type="button" aria-label="Close video">${svg('close')}</button></div>`:controls(kind));
    if(kind==='embed'){const f=document.createElement('iframe');f.className='tz-embed';f.src=embed;f.title=media.title||'Video';f.allow='autoplay; fullscreen; picture-in-picture';f.allowFullscreen=true;slot.append(f);}
    else if(kind==='direct'){
      let v=slot.querySelector('.card-video,.hero-video');
      if(!v){active.created=true;v=document.createElement('video');v.className='card-video';v.playsInline=true;v.preload='metadata';v.src=url;if(media.poster)v.poster=media.poster;slot.prepend(v);}
      active.video=v;v.loop=false;v.muted=false;v.currentTime=0;
      v.addEventListener('timeupdate',sync);
      v.onended=()=>{if(active?.video===v)stop();};
      v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});});
    } else {
      active.t=0;active.d=seconds(media.duration);
      active.timer=setInterval(()=>{if(!active||active.slot.classList.contains('is-paused'))return;active.t+=.25;if(active.t>=active.d)return stop();sync();},250);
    }
    watcher.observe(slot);sync();
  };
  window.tzMedia={toggle:(slot,media)=>{if(active?.slot===slot)setPaused(!slot.classList.contains('is-paused'));else play(slot,media);},stop};
  document.addEventListener('click',e=>{
    const b=e.target.closest('.tz-btn');if(!b||!active)return;
    e.stopPropagation();
    if(b.matches('.tz-toggle'))setPaused(!active.slot.classList.contains('is-paused'));
    else if(b.matches('.tz-close'))stop();
    else if(b.matches('.tz-mute')){active.video.muted=!active.video.muted;b.innerHTML=svg(active.video.muted?'mute':'sound');b.setAttribute('aria-label',active.video.muted?'Unmute':'Mute');}
    else if(b.matches('.tz-full')){const v=active.video;(v.requestFullscreen?v.requestFullscreen():v.webkitEnterFullscreen?.());}
  },true);
  document.addEventListener('input',e=>{
    if(!e.target.matches('.tz-seek')||!active)return;
    dragging=true;const f=e.target.value/1000;
    if(active.kind==='direct'&&active.video.duration)active.video.currentTime=f*active.video.duration;else if(active.kind==='scene')active.t=f*active.d;
    dragging=false;sync();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]'))stop();});

  // Real MP4/WebM cards: muted preview on hover/focus until someone presses play.
  window.prepareVideoCards=()=>{
    document.querySelectorAll('#project-grid [data-project]').forEach(slot=>{
      const project=window.PORTFOLIO.projects.find(p=>p.id===slot.dataset.project);
      const url=safe(project?.videoUrl);
      if(!url||!/\.(mp4|webm|mov)(\?|#|$)/i.test(url)||slot.querySelector('.card-video'))return;
      const v=document.createElement('video');v.className='card-video';v.muted=true;v.loop=true;v.playsInline=true;v.preload='metadata';v.src=url+'#t=0.1';if(project.poster)v.poster=project.poster;slot.prepend(v);
      const preview=on=>{if(active?.slot===slot)return;if(on&&!quietMode())v.play().catch(()=>{});else v.pause();};
      slot.addEventListener('pointerenter',()=>preview(true));slot.addEventListener('pointerleave',()=>preview(false));
      slot.addEventListener('focusin',()=>preview(true));slot.addEventListener('focusout',()=>preview(false));
    });
  };
})();
