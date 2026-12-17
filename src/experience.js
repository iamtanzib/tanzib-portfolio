(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const main = $('#main');
  const title = $('#work-title');
  const homeWorkTitle = title.textContent;
  const galleryTitle = window.PORTFOLIO.galleryTitle || 'Every cut. Every kind of story.';
  let transitioning = false;
  let activeTransition, navigationSequence = 0;
  let homeScroll = 0;
  const reduced = () => root.classList.contains('motion-paused') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isWork = () => /\/work(?:\.html)?\/?$/.test(location.pathname);

  function applyPage(gallery, category, target, restore) {
    root.dataset.view = gallery ? 'work' : 'home';
    document.title = gallery ? `The work — ${window.PORTFOLIO.name}` : (window.PORTFOLIO.seo?.title || `${window.PORTFOLIO.name} — Independent Video Editor`);
    title.textContent = gallery ? galleryTitle : homeWorkTitle;
    title.tabIndex = -1;
    $('#work-eyebrow').textContent = gallery ? 'The full collection' : 'Selected work';
    window.selectPortfolioCategory(category || (gallery ? 'all' : 'short'));
    window.setContactOpen(false);
    window.setPetOpen?.(false);
    $('#mobile-menu').hidden = true;
    $('.menu-toggle').setAttribute('aria-expanded', 'false');
    $('.menu-toggle').setAttribute('aria-label','Open menu');
    if (restore !== undefined) window.scrollTo({top:restore,behavior:'instant'});
    else if (target) document.querySelector(target)?.scrollIntoView({behavior:'instant',block:'start'});
    else window.scrollTo({top:0,behavior:'instant'});
    if (gallery) title.focus({preventScroll:true});
    else if (target) {const el=document.querySelector(target);el.tabIndex=-1;el.focus({preventScroll:true});}
    updateDepth();
    window.dispatchEvent(new Event('tanzib:page'));
  }

  async function navigate(url, gallery, target, pop = false, restore) {
    if (transitioning) {
      activeTransition?.skipTransition();
      main.getAnimations().forEach(animation=>animation.cancel());
    }
    const sequence=++navigationSequence;
    transitioning = true;
    if (!isWork() && gallery) {
      homeScroll = window.scrollY;
      history.replaceState({...history.state,homeScroll},'',location.href);
    }
    if (!pop) history.pushState({homeScroll},'',url);
    const update = () => {
      if(sequence !== navigationSequence) return;
      const category = new URL(location.href).searchParams.get('work');
      applyPage(gallery,category,target,restore);
    };
    try {
      if (!reduced() && document.startViewTransition) {
        activeTransition = document.startViewTransition(update);
        await activeTransition.finished;
      } else if (!reduced()) {
        await main.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-14px) scale(.99)'}],{duration:180,easing:'ease-in',fill:'forwards'}).finished;
        update();
        main.getAnimations().forEach(a=>a.cancel());
        await main.animate([{opacity:0,transform:'translateY(22px) scale(.99)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'}).finished;
      } else update();
    } catch (error) {
      if(error.name !== 'AbortError') throw error;
    } finally {if(sequence===navigationSequence)transitioning=false;}
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (link.matches('[data-work-page]')) {
      event.preventDefault();
      const destination=new URL('work.html',location.href);
      if(link.dataset.workCategory)destination.searchParams.set('work',link.dataset.workCategory);
      navigate(destination,true);
    } else if (link.matches('[data-home-work]')) {
      event.preventDefault(); navigate(new URL('./#work',location.href),false,'#work');
    } else if (isWork() && link.getAttribute('href')?.startsWith('#') && !link.hasAttribute('data-book-call')) {
      event.preventDefault(); const hash=link.getAttribute('href'); navigate(new URL('./'+hash,location.href),false,hash);
    }
  });
  window.addEventListener('popstate', event => {
    const gallery=isWork();
    if(root.dataset.view === (gallery?'work':'home') && !transitioning) return;
    navigate(location.href,gallery,location.hash,true,gallery?0:event.state?.homeScroll);
  });
  if (isWork()) {
    title.textContent=galleryTitle;
    $('#work-eyebrow').textContent='The full collection';
    document.title=`The work — ${window.PORTFOLIO.name}`;
  }

  window.goToPortfolioSection = async target => {
    if(isWork()) await navigate(new URL('./'+target,location.href),false,target);
    else document.querySelector(target)?.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'start'});
  };

  // Scroll-linked depth follows the visitor's hand. No scroll hijacking or endless bouncing.
  const depthTargets=[...document.querySelectorAll('.about-visual,.process-card,.booking-card')];
  depthTargets.forEach(el=>el.classList.add('depth-reveal'));
  const depthObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('depth-in');depthObserver.unobserve(entry.target);}
  }),{threshold:.12});
  depthTargets.forEach(el=>depthObserver.observe(el));
  const frameObserver = new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('frames-in');frameObserver.unobserve(entry.target);}
  }),{threshold:.04});
  frameObserver.observe($('#project-grid'));
  const aboutEl=$('#about');let scheduled=false;
  function updateDepth(){
    scheduled=false;
    if(reduced()){aboutEl.style.setProperty('--scene-travel','0');return;}
    const r=aboutEl.getBoundingClientRect();if(r.bottom<-innerHeight||r.top>innerHeight*2)return;
    const progress=Math.max(-1,Math.min(1,(innerHeight*.5-r.top)/innerHeight));
    aboutEl.style.setProperty('--scene-travel',String(progress));
  }
  window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(updateDepth);}},{passive:true});
  $('#motion-toggle').addEventListener('click',updateDepth);
  const hero=$('.hero-reel');
  hero.addEventListener('pointermove',e=>{
    if(reduced()||e.pointerType!=='mouse')return;
    const r=hero.getBoundingClientRect();
    hero.style.setProperty('--hero-x',`${(e.clientX-r.left)/r.width*2-1}`);
    hero.style.setProperty('--hero-y',`${(e.clientY-r.top)/r.height*2-1}`);
  });
  hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--hero-x','0');hero.style.setProperty('--hero-y','0');});
  updateDepth();
})();
