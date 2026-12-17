(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const pet = $('#studio-pet'), panel = $('#pet-panel'), toggle = $('#pet-toggle');
  const title = $('#pet-title'), copy = $('#pet-copy'), actions = $('#pet-actions');
  const root = document.documentElement;
  const petConfig=window.PORTFOLIO.pet || {};
  $('.pet-name').textContent=(petConfig.name || 'Pip')+' · Guide';
  $('#pet-invite').textContent=petConfig.hint || 'Need a little guide?';
  let stage = -1, reactionTimer, pointerQueued = false, lastPointer;
  const reduced = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const remember = (key,value) => {try{sessionStorage.setItem(key,value);}catch{}};
  const recalled = key => {try{return sessionStorage.getItem(key);}catch{return null;}};
  pet.hidden = recalled('pip-hidden') === 'true';
  const button = (action,label,primary=false) => `<button data-pet-action="${action}" class="${primary?'pet-primary':'pet-option'}">${label}<span aria-hidden="true">↗</span></button>`;
  const booking = () => `<div class="pet-convert"><a class="pet-primary" data-book-call href="${window.PORTFOLIO.bookingUrl}">Book a call <span aria-hidden="true">↗</span></a><a class="pet-whatsapp" href="${window.PORTFOLIO.whatsappUrl}" target="_blank" rel="noopener noreferrer"><span class="social-logo whatsapp-logo" aria-hidden="true"></span> Chat on WhatsApp</a></div>`;
  const dismissHint = () => {$('#pet-hint').hidden=true;remember('pip-introduced','true');};
  function react(kind='happy') {
    clearTimeout(reactionTimer); pet.classList.remove('pip-happy','pip-wave');
    requestAnimationFrame(()=>{pet.classList.add('pip-'+kind);reactionTimer=setTimeout(()=>pet.classList.remove('pip-happy','pip-wave'),1300);});
  }
  function openPet(open,keyboard=false) {
    panel.hidden=!open; pet.classList.toggle('pet-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close Pip guide':'Meet Pip, your studio guide');
    if(open){window.setContactOpen(false);dismissHint();react('wave');if(keyboard)actions.querySelector('button,a')?.focus();}
  }
  window.setPetOpen=openPet;
  function clearTour(){document.querySelectorAll('.pip-tour-stop').forEach(el=>el.classList.remove('pip-tour-stop'));}
  function welcome(){
    stage=-1;clearTour();title.textContent=petConfig.greeting || 'Hey, I’m Pip.';
    copy.textContent=petConfig.intro || 'Let me help you find your next great edit.';
    actions.innerHTML=button('tour','Take the quick tour',true)+`<div class="pet-option-grid">${button('styles','Find my style')}${button('price','What does it cost?')}${button('project','I have a project')}</div>`;
  }
  const steps=[
    {target:'#work',title:'Start with the work.',text:'Real edits for real clients. Hover or tap a card for a quick preview, then open it to watch with sound.'},
    {target:'#reviews',title:'Hear it from clients.',text:'Real words from people Tanzib edits for, straight from WhatsApp, Slack and Instagram.'},
    {target:'#pricing',title:'Pricing, made for you.',text:'No fixed packages. On a quick call Tanzib builds a price around your budget and your goals.'}
  ];
  async function tour(index){
    stage=index;clearTour();const step=steps[index];
    await window.goToPortfolioSection(step.target);
    $(step.target).classList.add('pip-tour-stop');
    openPet(true);
    title.textContent=step.title;copy.textContent=step.text;
    actions.innerHTML=`<div class="pet-progress" aria-label="Tour step ${index+1} of 3">${steps.map((_,i)=>`<i class="${i<=index?'done':''}"></i>`).join('')}<span>${index+1} / 3</span></div>`+
      (index<2?button('next',index===0?'Next: client reviews':'Next: pricing',true):booking())+
      `<div class="pet-tour-nav">${index?'<button data-pet-action="previous">← Previous</button>':'<span></span>'}<button data-pet-action="home">End tour</button></div>`;
  }
  const styles={short:{name:'Short-form',text:'Reels, Shorts and ads with a strong hook, clean captions and a rhythm that keeps people watching.'},long:{name:'YouTube & VSL',text:'Long-form stories and sales videos with pacing, B-roll and sound that hold attention to the end.'},podcast:{name:'Podcasts',text:'Cold opens and intros that turn a conversation into a scroll-stopping moment.'}};
  function showStyle(category){
    const style=styles[category];title.textContent=style.name+'? Nice.';copy.textContent=style.text;
    actions.innerHTML=button('see-'+category,'Show me these edits',true)+button('project','Talk about my project');
    react();
  }
  actions.addEventListener('click',event=>{
    const el=event.target.closest('[data-pet-action]');if(!el)return;
    const action=el.dataset.petAction;
    if(action==='tour')tour(0);
    else if(action==='next')tour(Math.min(2,stage+1));
    else if(action==='previous')tour(Math.max(0,stage-1));
    else if(action==='home')welcome();
    else if(action==='styles'){
      stage=-1;clearTour();title.textContent='What are we making?';copy.textContent='Pick a format. I’ll point you toward the right kind of work.';
      actions.innerHTML=`<div class="pet-style-grid">${Object.entries(styles).map(([key,style])=>button('style-'+key,style.name)).join('')}</div><button class="pet-back" data-pet-action="home">← Back</button>`;
    } else if(action.startsWith('style-'))showStyle(action.slice(6));
    else if(action.startsWith('see-')){openPet(false);clearTour();window.selectPortfolioCategory?.(action.slice(4));window.goToPortfolioSection('#work');}
    else if(action==='price'){stage=-1;clearTour();title.textContent='What will it cost?';copy.textContent='Every project gets a custom price that fits your budget. Book a quick call or message on WhatsApp and you will have a clear number fast.';actions.innerHTML=booking()+'<button class="pet-back" data-pet-action="home">← Back</button>';react();}
    else if(action==='project'){
      stage=-1;clearTour();title.textContent='Let’s make it happen.';copy.textContent='Tell Tanzib what you’re making, your timeline, and a reference you love. Call or chat—your choice.';
      actions.innerHTML=booking()+'<button class="pet-back" data-pet-action="home">← Back</button>';react('wave');
    }
  });
  toggle.addEventListener('click',e=>{if(panel.hidden)react();openPet(panel.hidden,e.detail===0);});
  $('#pet-close').addEventListener('click',()=>{openPet(false);clearTour();toggle.focus();});
  $('#pet-hide').addEventListener('click',()=>{openPet(false);clearTour();pet.hidden=true;remember('pip-hidden','true');});
  $('#show-pip').addEventListener('click',()=>{pet.hidden=false;remember('pip-hidden','false');welcome();openPet(true);toggle.focus({preventScroll:true});});
  $('#pet-dismiss').addEventListener('click',dismissHint);
  $('#pet-invite').addEventListener('click',()=>{dismissHint();openPet(true);});
  $('#pet-highfive').addEventListener('click',()=>{react();copy.textContent='✋ That’s the energy. Now, let’s make something people want to watch.';});
  document.addEventListener('click',e=>{
    if(!panel.hidden&&!e.composedPath().includes(pet)&&!e.target.closest('#show-pip')){openPet(false);clearTour();}
    if(e.target.closest('#pet-panel [data-book-call], #pet-panel [data-work-page]')){openPet(false);clearTour();}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){openPet(false);clearTour();toggle.focus();}});
  // A living little character: eyes follow the pointer, hands wave nearby, taps squash and spring.
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||reduced()||pet.hidden||document.hidden)return;
    lastPointer={x:e.clientX,y:e.clientY};if(pointerQueued)return;pointerQueued=true;
    requestAnimationFrame(()=>{
      pointerQueued=false;const r=toggle.getBoundingClientRect();
      const x=lastPointer.x-r.left-r.width/2,y=lastPointer.y-r.top-r.height/2;
      pet.style.setProperty('--look-x',`${Math.max(-4,Math.min(4,x/90))}px`);
      pet.style.setProperty('--look-y',`${Math.max(-3,Math.min(3,y/100))}px`);
      pet.classList.toggle('pip-curious',Math.hypot(x,y)<160);
    });
  },{passive:true});
  $('#motion-toggle').addEventListener('click',()=>{if(reduced()){pet.style.setProperty('--look-x','0px');pet.style.setProperty('--look-y','0px');}});
  welcome();
  // One invitation per session, no automatic panel or focus stealing.
  if(petConfig.enabled!==false&&petConfig.autoHint!==false&&!pet.hidden&&recalled('pip-introduced')!=='true')setTimeout(()=>{
    if(panel.hidden&&$('#social-menu').hidden&&!document.querySelector('dialog[open]')&&!pet.hidden){$('#pet-hint').hidden=false;react('wave');remember('pip-introduced','true');}
  },6500);
})();
