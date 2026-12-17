// Page renderer shared by build.mjs (static fallback, copy catalog) and the Worker (live content from the admin).
// Everything a crawler should read is rendered into the HTML: AI crawlers don't run JavaScript.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = v => String(v).replace(/<br\s*\/?>/g, '\n').replace(/<\/span><\/span><span class="line">/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').trim();
const lines = (tag, text) => tag === 'h1'
  ? String(text).split('\n').map(l => `<span class="line"><span>${esc(l)}</span></span>`).join('')
  : String(text).split('\n').map(esc).join('<br>');
const COPY = /<(h1|h2|h3|p|span|b|small)\b([^>]*?)\sdata-cms-text="([\w-]+)"([^>]*)>([\s\S]*?)<\/\1>/g;

export const DEFAULT_CATEGORIES = [{ id: 'short', label: 'Short-form' }, { id: 'long', label: 'YouTube & VSL' }, { id: 'podcast', label: 'Cold opens' }, { id: 'intro', label: 'Podcast intros' }];

// Every data-cms-text element in the template, for the admin's text editor.
export function copyCatalog(tpl) {
  return [...tpl.matchAll(COPY)].map(([, tag, , key, , inner]) => ({ key, group: key.split('-')[0], tag, value: strip(inner) }));
}

const abs = (origin, u) => !u ? '' : /^https?:\/\//.test(u) ? u : origin + (u.startsWith('/') ? u : '/' + u);
const iso = d => { const [m, s] = String(d || '').split(':').map(Number); return Number.isFinite(m) && Number.isFinite(s) ? `PT${m}M${s}S` : undefined; };
const first = d => String(d.name || '').split(' ')[0];
const visible = d => (d.projects || []).filter(p => p.visible !== false && (p.videoUrl || p.poster));

function jsonLd(d, origin, path) {
  const o = origin || '';
  const person = {
    '@type': 'Person', '@id': `${o}/#person`, name: d.name, alternateName: d.about?.alternateNames?.length ? d.about.alternateNames : [...new Set([first(d), `${d.name} video editor`, 'iamtanzib'])].filter(n => n !== d.name),
    jobTitle: d.about?.jobTitle || 'Video editor', description: d.about?.bio, url: `${o}/`, image: abs(o, 'assets/clients/tanzib.jpg'),
    address: { '@type': 'PostalAddress', addressCountry: 'BD' }, homeLocation: { '@type': 'Country', name: d.about?.location || 'Bangladesh' },
    knowsAbout: d.about?.skills, sameAs: [d.instagramUrl, d.xUrl, d.facebookUrl, ...(d.about?.sameAs || [])].filter(Boolean),
    hasOccupation: { '@type': 'Occupation', name: 'Video editor', skills: (d.about?.skills || []).join(', ') }
  };
  const graph = [
    { '@type': 'WebSite', '@id': `${o}/#website`, url: `${o}/`, name: d.name, alternateName: [first(d), o.replace(/^https?:\/\//, '')].filter(n => n && n !== d.name), description: d.seo?.description, inLanguage: 'en', publisher: { '@id': `${o}/#person` } },
    { '@type': 'ProfilePage', '@id': `${o}${path}#page`, url: `${o}${path}`, name: d.seo?.title, isPartOf: { '@id': `${o}/#website` }, mainEntity: { '@id': `${o}/#person` }, dateModified: d.updatedAt || undefined },
    person,
    {
      '@type': 'ProfessionalService', '@id': `${o}/#service`, name: `${d.name} Video Editing`, url: `${o}/`, image: abs(o, 'assets/clients/tanzib.jpg'),
      founder: { '@id': `${o}/#person` }, areaServed: 'Worldwide', address: { '@type': 'PostalAddress', addressCountry: 'BD' },
      description: d.seo?.description, sameAs: person.sameAs,
      hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Video editing services', itemListElement: (d.categories || DEFAULT_CATEGORIES).map(c => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: `${c.label} video editing` } })) }
    },
    d.sections?.faq !== false && { '@type': 'FAQPage', '@id': `${o}/#faq`, mainEntity: (d.faq || []).map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) },
    {
      '@type': 'ItemList', '@id': `${o}/#work`, name: `Videos edited by ${d.name}`, itemListElement: visible(d).map((p, i) => ({
        '@type': 'ListItem', position: i + 1, item: {
          '@type': 'VideoObject', name: `${p.title}${p.client ? ` | ${p.client}` : ''}`, description: `${p.type || 'Video'} edited by ${d.name}${p.client ? ` for ${p.client}` : ''}.`,
          thumbnailUrl: abs(o, p.poster), contentUrl: abs(o, p.videoSd || p.videoUrl), uploadDate: p.date || d.launchDate || '2026-12-17', duration: iso(p.duration),
          creator: { '@id': `${o}/#person` }
        }
      }))
    }
  ];
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph.filter(Boolean) }).replace(/</g, '\\u003c');
}

// square: WhatsApp shows link previews as a ~100 px square, so it gets a square image made for that size.
export function render(tpl, d, { origin = '', path = '/', square = false } = {}) {
  const work = path === '/work';
  const title = work ? `Work | ${d.name}, video editor` : d.seo?.title || `${d.name} | Video editor`;
  const desc = d.seo?.description || '';
  const url = `${origin}${work ? '/work' : '/'}`;
  const image = abs(origin, d.seo?.image || (square ? 'assets/og-square-v2.jpg' : 'assets/og-share.jpg'));
  const [iw, ih] = d.seo?.image || !square ? [1200, 630] : [600, 600];
  const a = d.appearance || {};
  const hero = visible(d).find(p => (p.orientation ? p.orientation === 'vertical' : p.category === 'short') && p.preview && p.poster);
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<meta name="author" content="${esc(d.name)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1, max-snippet:-1">`,
    origin && `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="theme-color" content="${esc(a.background || '#f5f8ff')}">`,
    `<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="${esc(d.seo?.favicon || 'assets/favicon.svg?v=2')}" type="image/svg+xml"><link rel="icon" href="assets/icon-192.png?v=2" type="image/png" sizes="192x192"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png?v=2"><link rel="manifest" href="site.webmanifest?v=2">`,
    `<meta property="og:type" content="profile"><meta property="og:site_name" content="${esc(d.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">`,
    origin && `<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}"><meta property="og:image:width" content="${iw}"><meta property="og:image:height" content="${ih}"><meta property="og:image:alt" content="${esc(d.name)}, video editor">`,
    `<meta property="profile:first_name" content="${esc(first(d))}">${d.name.includes(' ') ? `<meta property="profile:last_name" content="${esc(d.name.split(' ').slice(1).join(' '))}">` : ''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">`,
    origin && `<meta name="twitter:image" content="${esc(image)}">`,
    /x\.com\/([\w]+)/.test(d.xUrl || '') && `<meta name="twitter:creator" content="@${esc(/x\.com\/([\w]+)/.exec(d.xUrl)[1])}">`,
    d.seo?.googleVerification && `<meta name="google-site-verification" content="${esc(d.seo.googleVerification)}">`,
    d.seo?.bingVerification && `<meta name="msvalidate.01" content="${esc(d.seo.bingVerification)}">`,
    hero && `<link rel="preload" as="image" href="${esc(hero.poster)}" fetchpriority="high">`,
    `<link rel="alternate" type="text/plain" href="/llms.txt" title="About ${esc(d.name)} for AI assistants">`,
    `<script type="application/ld+json">${jsonLd(d, origin, work ? '/work' : '/')}</script>`,
    `<script>window.PORTFOLIO=${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`
  ].filter(Boolean).join('\n  ');

  const copy = d.copy || {};
  let html = tpl
    .replace('<html lang="en">', `<html lang="en" style="--cms-accent:${esc(a.accent || '#1f6fff')};--cms-paper:${esc(a.background || '#f5f8ff')}" data-cms-font="${esc(a.font || 'Manrope')}" data-cms-radius="${esc(a.roundness || 'soft')}" data-cms-spacing="${esc(a.spacing || 'comfortable')}">`)
    .replace('<!--HEAD-->', head)
    .replace(COPY, (all, tag, pre, key, post, inner) => {
      const v = copy[key];
      const body = typeof v === 'string' && v.trim() ? lines(tag, v) : /</.test(inner) ? inner : lines(tag, inner);
      return `<${tag}${pre} data-cms-text="${key}"${post}>${body}</${tag}>`;
    })
    .replace(/<span data-name>[^<]*<\/span>/g, `<span data-name>${esc(d.name)}</span>`)
    .replace(/<span data-short-name>[^<]*<\/span>/g, `<span data-short-name>${esc(first(d))}</span>`)
    .replace(/data-wa href="[^"]*"/g, `data-wa href="${esc(d.whatsappUrl)}"`)
    .replace(/data-book-call href="[^"]*"/g, `data-book-call href="${esc(d.bookingUrl)}"`)
    .replace(/id="booking-external" href="[^"]*"/, `id="booking-external" href="${esc(d.bookingUrl)}"`)
    .replace(/data-social="(\w+)" href="[^"]*"/g, (_, k) => `data-social="${k}" href="${esc(d[k + 'Url'] || '#')}"`)
    .replace('<!--STATS-->', (d.stats || []).map(s => `<div><strong><span data-count="${Number(s.value) || 0}"${s.decimals ? ` data-decimals="${Number(s.decimals)}"` : ''}>${(Number(s.value) || 0).toFixed(s.decimals || 0)}</span>${s.suffix ? `<em>${esc(s.suffix)}</em>` : ''}</strong><span>${esc(s.label)}${s.stars ? ' <b class="ab-stars" aria-label="5 out of 5 stars">★★★★★</b>' : ''}</span></div>`).join(''))
    .replace('<!--FAQ-->', (d.faq || []).map(f => `<details><summary>${esc(f.question)}<span class="faq-plus" aria-hidden="true"></span></summary><div class="fq-a"><p>${esc(f.answer)}</p></div></details>`).join(''))
    .replace('<!--REVIEWS-->', (d.testimonials || []).filter(t => t.text).map(t => `<figure class="tm-card"><blockquote>${esc(t.text)}</blockquote><figcaption><b>${esc(t.name)}</b>, ${esc(t.role || 'Client')}</figcaption></figure>`).join(''))
    .replace('<div class="wk-grid" id="project-grid" role="tabpanel" aria-live="polite"></div>', `<div class="wk-grid" id="project-grid" role="tabpanel" aria-live="polite"><ul class="wk-seo">${visible(d).map(p => `<li>${esc(p.type)}: ${esc(p.title)}${p.client ? ` for ${esc(p.client)}` : ''} (${esc(p.duration)})</li>`).join('')}</ul></div>`);
  for (const [id, on] of Object.entries(d.sections || {})) {
    if (on !== false) continue;
    html = html.replace(new RegExp(`(<section[^>]*id="${id}")`), '$1 hidden').replace(new RegExp(`<a href="#${id}">`, 'g'), `<a href="#${id}" hidden>`);
  }
  return html;
}

// Plain-text profile for AI assistants (llms.txt convention).
export function llms(d, origin) {
  const o = origin || '';
  const cats = d.categories || DEFAULT_CATEGORIES;
  return `# ${d.name}, video editor

> ${d.about?.bio || d.seo?.description || ''}

${d.name} is a ${d.about?.jobTitle?.toLowerCase() || 'video editor'} based in ${d.about?.location || 'Bangladesh'}, available for freelance work worldwide.

## What ${d.name} edits
${cats.map(c => `- ${c.label}: ${visible(d).filter(p => p.category === c.id).map(p => `${p.title}${p.client ? ` (${p.client})` : ''}`).join('; ') || 'on request'}`).join('\n')}

## Skills
${(d.about?.skills || []).map(s => `- ${s}`).join('\n')}

## Numbers
${(d.stats || []).map(s => `- ${s.label}: ${s.value}${s.suffix || ''}`).join('\n')}

## What clients say
${(d.testimonials || []).filter(t => t.text).map(t => `- "${t.text}" (${t.name}, ${t.role || 'client'})`).join('\n')}

## FAQ
${(d.faq || []).map(f => `### ${f.question}\n${f.answer}`).join('\n\n')}

## Contact
- Website: ${o}/
- Portfolio: ${o}/work
- Book a call: ${d.bookingUrl}
- WhatsApp: ${d.whatsappUrl}
${[['Instagram', d.instagramUrl], ['X', d.xUrl], ['Facebook', d.facebookUrl]].filter(x => x[1]).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
`;
}
