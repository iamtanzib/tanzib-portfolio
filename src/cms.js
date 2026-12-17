(() => {
 const preview=new URL(location.href).searchParams.has('preview');
 if(preview){try{const draft=sessionStorage.getItem('tanzib-draft-preview');if(draft)window.PORTFOLIO=JSON.parse(draft);}catch{}}
 const data=window.PORTFOLIO,root=document.documentElement;
 const equal=(a,b)=>String(a).replace(/\s+/g,' ').trim()===String(b).replace(/\s+/g,' ').trim();
 document.querySelectorAll('[data-cms-text]').forEach(el=>{
  const value=data.copy?.[el.dataset.cmsText];if(value===undefined||equal(el.textContent,value))return;
  el.replaceChildren();String(value).split('\n').forEach((line,i)=>{
   if(el.tagName==='H1'){const wrap=document.createElement('span'),inner=document.createElement('span');wrap.className='line';inner.textContent=line;wrap.append(inner);el.append(wrap);}
   else{if(i)el.append(document.createElement('br'));el.append(document.createTextNode(line));}
  });
 });
 const appearance=data.appearance||{};
 root.style.setProperty('--cms-accent',appearance.accent||'#7037ee');root.style.setProperty('--cms-paper',appearance.background||'#f7f5f2');
 root.dataset.cmsFont=appearance.font||'Manrope';root.dataset.cmsRadius=appearance.roundness||'soft';root.dataset.cmsSpacing=appearance.spacing||'comfortable';root.dataset.cmsSamples=String(appearance.showSamples!==false);root.dataset.cmsPet=String(data.pet?.enabled!==false);
 if(appearance.font&&appearance.font!=='Manrope'){const link=document.createElement('link');link.rel='stylesheet';link.href=`https://fonts.googleapis.com/css2?family=${encodeURIComponent(appearance.font).replace(/%20/g,'+')}:wght@400;500;600;700;800&display=swap`;document.head.append(link);}
 for(const [id,visible] of Object.entries(data.sections||{})){
  const section=id==='tools'?document.querySelector('.tool-strip'):document.getElementById(id);
  if(section && visible===false)section.hidden=true;
  if(visible===false)document.querySelectorAll(`.desktop-nav a[href="#${id}"],.mobile-nav a[href="#${id}"],.footer-top a[href="#${id}"]`).forEach(a=>a.hidden=true);
 }
 if(data.faq){const list=document.querySelector('.faq-list');list.replaceChildren();data.faq.forEach((item,i)=>{
  const details=document.createElement('details'),summary=document.createElement('summary'),plus=document.createElement('span'),p=document.createElement('p');
  if(i===0)details.open=true;summary.append(document.createTextNode(item.question));plus.className='faq-plus';summary.append(plus);p.textContent=item.answer;details.append(summary,p);list.append(details);
 });}
 if(data.pricing.tiers){const group=document.querySelector('.edit-tier');group.replaceChildren();data.pricing.tiers.forEach(t=>{const b=document.createElement('button');b.dataset.rate=t.rate;b.dataset.tier=t.name;b.textContent=t.name;const active=t.rate===data.pricing.short;b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);group.append(b);});}
 if(data.labels?.call && data.labels.call!=='Book a call')document.querySelectorAll('[data-book-call],a[href="#contact"]').forEach(a=>{[...a.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.textContent=data.labels.call+' ');});
 const b=data.booking||{};document.querySelector('.booking-dialog-header p').textContent=`${b.duration||30} min · ${b.location||'Google Meet'} · Times shown in your timezone`;
 document.querySelector('#booking-title').textContent=`${data.labels?.call || 'Book a call'} with ${data.name}.`;
 const hours=document.querySelector('.booking-hours strong');if(hours)hours.textContent=b.hours||'8 AM – 3 AM next day';
 const fallback=document.querySelector('.booking-fallback');if(fallback?.firstChild)fallback.firstChild.textContent=`Every day · ${b.hours||'8 AM–3 AM next day'} (${b.timezone||'Asia/Dhaka'}). `;
 const symbol=new Intl.NumberFormat('en',{style:'currency',currency:data.pricing.currency||'USD',maximumFractionDigits:0}).format(0).replace(/[0\s,.]/g,'');document.querySelectorAll('.price').forEach(p=>{const n=[...p.childNodes].find(x=>x.nodeType===3);if(n)n.textContent=symbol;});
 if(preview){const marker=document.createElement('div');marker.className='cms-preview-marker';marker.textContent='Draft preview';document.body.append(marker);
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='TANZIB_PREVIEW')return;const value=JSON.stringify(event.data.content);try{if(sessionStorage.getItem('tanzib-draft-preview')===value)return;sessionStorage.setItem('tanzib-draft-preview',value);location.reload();}catch{}});
 }
})();
