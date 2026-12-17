/* Runtime bits of the content that the server render can't do: an optional web font and booking labels. */
(() => {
  const data = window.PORTFOLIO; if (!data) return;
  const a = data.appearance || {};
  if (a.font && a.font !== 'Manrope') { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(a.font).replace(/%20/g, '+')}:wght@400;500;600;700;800&display=swap`; document.head.append(link); }
  if (a.motion === false) document.documentElement.classList.add('motion-paused');
  if (data.pet?.enabled === false) document.documentElement.dataset.cmsPet = 'false';
  const call = data.labels?.call;
  if (call && call !== 'Book a call') document.querySelectorAll('.header-cta, .hero-actions [data-book-call], .wk-more [data-book-call]').forEach(el => { [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).forEach(n => n.textContent = call + ' '); });
  const b = data.booking || {};
  document.querySelector('.booking-dialog-header p').textContent = `${b.duration || 30} min · ${b.location || 'Google Meet'} · Times shown in your time zone`;
  document.querySelector('#booking-title').textContent = `${call || 'Book a call'} with ${data.name}.`;
})();
