import { useEffect, useRef, useState } from 'react';
import { Film, Type, MessagesSquare, HelpCircle, UserRound, Phone, Palette, Smile, Image as ImageIcon, History, Plus, Trash2, ChevronUp, ChevronDown, GripVertical, Eye, EyeOff, Save, Upload, Check, Menu, X, RotateCcw, Download, Globe, Loader2, Camera, ArrowUpRight, ExternalLink, BarChart3 } from 'lucide-react';
import catalog from '../../worker/build/copy-catalog.json';

type Any = any;
const TABS = [
  ['visitors', 'Visitors', BarChart3], ['videos', 'Videos', Film], ['text', 'Page text', Type], ['reviews', 'Reviews', MessagesSquare], ['faq', 'FAQ', HelpCircle],
  ['profile', 'Profile & SEO', UserRound], ['contact', 'Contact & booking', Phone], ['design', 'Design', Palette], ['pip', 'Pip helper', Smile],
  ['media', 'Uploads', ImageIcon], ['history', 'History & backup', History]
] as const;
const GROUPS: Record<string, string> = { hero: 'Hero', about: 'About', work: 'Work', process: 'How I work', pricing: 'Pricing', reviews: 'Reviews', faq: 'FAQ', contact: 'Contact', footer: 'Footer' };
const PLATFORMS = ['WhatsApp', 'Instagram', 'Slack', 'Email', 'Upwork', 'Fiverr', 'LinkedIn'];

async function api(path: string, method = 'GET', body?: Any) {
  const r = await fetch('/api/admin/' + path, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d: Any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong.');
  return d;
}
const when = (v?: string | null) => v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'never';
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const idFrom = (t: string) => (t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video') + '-' + Math.random().toString(36).slice(2, 6);

// One small file (cover, photo) in one request.
async function uploadSmall(blob: Blob, name: string) {
  const r = await fetch('/api/admin/media', { method: 'POST', headers: { 'content-type': blob.type, 'x-file-name': encodeURIComponent(name) }, body: blob });
  const d: Any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Upload failed.');
  return d;
}
// Videos of any size: R2 multipart in 20 MB parts, three at a time. R2 needs every part but the last to be the same size.
const PART = 20 * 1024 * 1024;
async function uploadBig(file: File, progress: (p: number) => void) {
  const type = file.type || (file.name.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4');
  const { key, uploadId } = await api('upload/start', 'POST', { name: file.name, type });
  const count = Math.max(1, Math.ceil(file.size / PART)), parts: Any[] = [], sent = new Array(count).fill(0);
  const one = (n: number) => new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api/admin/upload/part?key=${encodeURIComponent(key)}&uploadId=${encodeURIComponent(uploadId)}&part=${n}`);
    xhr.upload.onprogress = e => { sent[n - 1] = e.loaded; progress(sent.reduce((a, b) => a + b, 0) / file.size); };
    xhr.onload = () => { try { const d = JSON.parse(xhr.responseText); if (xhr.status >= 300) throw new Error(d.error); parts.push(d); resolve(); } catch (e) { reject(e instanceof Error && e.message ? e : new Error('Part upload failed.')); } };
    xhr.onerror = () => reject(new Error('The connection dropped. Try again.'));
    xhr.send(file.slice((n - 1) * PART, n * PART));
  });
  try {
    let next = 1;
    const lane = async () => { while (next <= count) { const n = next++; let tries = 0; for (;;) { try { await one(n); break; } catch (e) { if (++tries >= 3) throw e; } } } };
    await Promise.all([lane(), lane(), lane()]);
    parts.sort((a, b) => a.partNumber - b.partNumber);
    return await api('upload/complete', 'POST', { key, uploadId, parts, type, name: file.name });
  } catch (e) { api('upload/abort', 'POST', { key, uploadId }).catch(() => {}); throw e; }
}
// Duration and shape straight from the file, before it is uploaded.
const probe = (src: string) => new Promise<{ duration: number; w: number; h: number }>((resolve, reject) => {
  const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.src = src;
  v.onloadedmetadata = () => resolve({ duration: v.duration, w: v.videoWidth, h: v.videoHeight }); v.onerror = () => reject(new Error('This video could not be read.'));
});

export default function Dashboard() {
  const [draft, setDraft] = useState<Any>(null), [saved, setSaved] = useState(''), [published, setPublished] = useState(''), [revision, setRevision] = useState(0), [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [stats, setStats] = useState<Any>(null), [days, setDays] = useState(7);
  const [tab, setTab] = useState<string>(new URL(location.href).searchParams.get('tab') || 'videos'), [busy, setBusy] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const [media, setMedia] = useState<Any[]>([]), [versions, setVersions] = useState<Any[]>([]), [nav, setNav] = useState(false), [filter, setFilter] = useState('all'), [open, setOpen] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ id: string; p: number } | null>(null), [cover, setCover] = useState<{ index: number; src: string } | null>(null), [confirm, setConfirm] = useState<Any>(null), [drag, setDrag] = useState<number | null>(null);
  const draftRef = useRef<Any>(null), importRef = useRef<HTMLInputElement>(null);
  const dirty = draft && JSON.stringify(draft) !== saved, unpublished = draft && JSON.stringify(draft) !== published;

  const load = async () => { const s = await api('state'); setDraft(s.draft); setSaved(JSON.stringify(s.draft)); setPublished(JSON.stringify(s.published)); setRevision(s.revision); setPublishedAt(s.publishedAt); };
  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  useEffect(() => { draftRef.current = draft; }, [draft]);
  useEffect(() => { if (!dirty) return; const w = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; }; addEventListener('beforeunload', w); return () => removeEventListener('beforeunload', w); }, [dirty]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(t); }, [notice]);
  useEffect(() => { if (tab === 'media') api('media').then(setMedia).catch(e => setError(e.message)); if (tab === 'history') api('versions').then(setVersions).catch(e => setError(e.message)); if (tab === 'visitors') api('stats?days=' + days).then(setStats).catch(e => setError(e.message)); }, [tab, days]);

  const set = (path: string, value: Any) => setDraft((old: Any) => { const next = structuredClone(old), keys = path.split('.'); let t = next; for (const k of keys.slice(0, -1)) t = t[k] ??= {}; t[keys.at(-1)!] = value; return next; });
  const get = (path: string) => path.split('.').reduce((v: Any, k) => v?.[k], draft);
  const run = async (label: string, fn: () => Promise<Any>) => { setBusy(label); setError(''); try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(''); } };
  const save = async () => { const snap = structuredClone(draftRef.current); const r = await api('draft', 'PUT', { content: snap, revision }); setRevision(r.revision); setSaved(JSON.stringify(snap)); return { revision: r.revision, snap }; };
  const publish = () => run('Publishing', async () => { const s = await save(); const r = await api('publish', 'POST', { revision: s.revision }); setPublished(JSON.stringify(s.snap)); setPublishedAt(r.publishedAt); setNotice('Published. The live site is updated.'); });
  const preview = () => run('Saving', async () => { if (dirty) await save(); window.open('/?preview=1', '_blank'); });
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (!busy) run('Saving', async () => { await save(); setNotice('Draft saved.'); }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [revision, busy]);

  if (!draft) return <main className="admin-loading"><div className="login-mark">t.</div>{error ? <><h1>Couldn’t open the dashboard.</h1><p>{error}</p><a href="/admin/">Sign in again</a></> : <><Loader2 className="spin" /><p>Loading…</p></>}</main>;

  const move = (path: string, from: number, to: number) => { const a = [...get(path)]; if (to < 0 || to >= a.length || from === to) return; const [x] = a.splice(from, 1); a.splice(to, 0, x); set(path, a); };
  const remove = (path: string, i: number, what: string) => setConfirm({ title: `Remove this ${what}?`, text: 'It leaves your draft now. The live site changes when you publish.', action: () => set(path, get(path).filter((_: Any, j: number) => j !== i)) });
  const tools = (path: string, i: number, what: string) => <span className="row-tools"><button title="Move up" aria-label="Move up" onClick={() => move(path, i, i - 1)}><ChevronUp size={16} /></button><button title="Move down" aria-label="Move down" onClick={() => move(path, i, i + 1)}><ChevronDown size={16} /></button><button title="Remove" aria-label={`Remove ${what}`} onClick={() => remove(path, i, what)}><Trash2 size={15} /></button></span>;
  const field = (path: string, label: string, type = 'text', hint = '', options?: (string | [string, string])[]) => <label className={'field' + (type === 'textarea' ? ' full' : '')} key={path}><span>{label}</span>
    {type === 'textarea' ? <textarea rows={3} value={get(path) ?? ''} onChange={e => set(path, e.target.value)} />
      : type === 'select' ? <select value={get(path) ?? ''} onChange={e => set(path, e.target.value)}>{options!.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>)}</select>
        : type === 'checkbox' ? <span className="switch-row"><input type="checkbox" checked={!!get(path)} onChange={e => set(path, e.target.checked)} /><span>{get(path) ? 'On' : 'Off'}</span></span>
          : <input type={type} value={get(path) ?? ''} onChange={e => set(path, type === 'number' ? Number(e.target.value) : e.target.value)} />}
    {hint && <small>{hint}</small>}</label>;
  const imageField = (path: string, label: string, hint = '') => <div className="field" key={path}><span>{label}</span><div className="image-row">{get(path) ? <img src={get(path)} alt="" /> : <i />}<label className="secondary small">{busy === 'Uploading ' + path ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}Upload<input hidden type="file" accept="image/*" onChange={e => { const f = e.target.files?.[0]; if (f) run('Uploading ' + path, async () => { const m = await uploadSmall(f, f.name); set(path, m.url); }); e.target.value = ''; }} /></label></div><input value={get(path) ?? ''} onChange={e => set(path, e.target.value)} placeholder="or paste a link" />{hint && <small>{hint}</small>}</div>;

  // ---- Videos
  const cats: Any[] = draft?.categories || [];
  const addVideo = (file: File) => {
    const id = idFrom(file.name.replace(/\.[^.]+$/, '')), local = URL.createObjectURL(file);
    const cat = filter !== 'all' ? filter : cats[0]?.id;
    setDraft((d: Any) => ({ ...d, projects: [{ id, title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '), client: '', category: cat, type: cats.find((c: Any) => c.id === cat)?.label || 'Video', duration: '', videoUrl: '', poster: '', visible: false }, ...d.projects] }));
    setOpen(id); setUpload({ id, p: 0 }); setError('');
    (async () => {
      try {
        const meta = await probe(local);
        const patch = (p: Any) => setDraft((d: Any) => ({ ...d, projects: d.projects.map((x: Any) => x.id === id ? { ...x, ...p } : x) }));
        patch({ duration: mmss(meta.duration), orientation: meta.h > meta.w ? 'vertical' : 'wide' });
        const item = await uploadBig(file, p => setUpload({ id, p }));
        patch({ videoUrl: item.url, videoSd: item.url, visible: true });
        setUpload(null);
        const index = draftRef.current.projects.findIndex((x: Any) => x.id === id);
        setCover({ index, src: local });
        setNotice('Video uploaded. Pick a cover frame next.');
      } catch (e) { setUpload(null); setError(e instanceof Error ? e.message : 'Upload failed.'); }
    })();
  };
  const replaceVideo = (i: number, file: File) => {
    const id = draft.projects[i].id; setUpload({ id, p: 0 });
    run('', async () => {
      const meta = await probe(URL.createObjectURL(file));
      const item = await uploadBig(file, p => setUpload({ id, p }));
      setDraft((d: Any) => ({ ...d, projects: d.projects.map((x: Any) => x.id === id ? { ...x, videoUrl: item.url, videoSd: item.url, preview: '', duration: mmss(meta.duration), orientation: meta.h > meta.w ? 'vertical' : 'wide' } : x) }));
      setNotice('Video replaced. Pick a new cover if you like.');
    }).finally(() => setUpload(null));
  };
  const videosPage = <>
    <section className="card"><div className="card-heading"><h2>Tabs on the work section</h2><button className="secondary small" onClick={() => set('categories', [...cats, { id: 'tab-' + Math.random().toString(36).slice(2, 6), label: 'New tab' }])}><Plus size={14} />Add tab</button></div>
      <p className="card-copy">Rename, reorder or add tabs. Every video belongs to one tab.</p>
      {cats.map((c: Any, i: number) => <div className="compact-row" key={c.id}>{field(`categories.${i}.label`, 'Tab name')}<small className="muted">{draft.projects.filter((p: Any) => p.category === c.id).length} videos</small><span className="row-tools"><button aria-label="Move up" onClick={() => move('categories', i, i - 1)}><ChevronUp size={16} /></button><button aria-label="Move down" onClick={() => move('categories', i, i + 1)}><ChevronDown size={16} /></button><button aria-label="Remove tab" onClick={() => draft.projects.some((p: Any) => p.category === c.id) ? setError('Move or remove the videos in this tab first.') : remove('categories', i, 'tab')}><Trash2 size={15} /></button></span></div>)}
    </section>
    <div className="list-toolbar"><div className="chips"><button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All {draft.projects.length}</button>{cats.map((c: Any) => <button key={c.id} className={filter === c.id ? 'on' : ''} onClick={() => setFilter(c.id)}>{c.label} {draft.projects.filter((p: Any) => p.category === c.id).length}</button>)}</div>
      <label className="primary"><Upload size={16} />Upload a video<input hidden type="file" accept="video/mp4,video/quicktime,video/webm" onChange={e => { const f = e.target.files?.[0]; if (f) addVideo(f); e.target.value = ''; }} /></label></div>
    <p className="help-note">Drag the handle to change the order. The order here is the order on the site, inside each tab.</p>
    {draft.projects.map((p: Any, i: number) => (filter === 'all' || p.category === filter) && <article key={p.id} className={'card video-row' + (drag === i ? ' dragging' : '') + (p.visible === false ? ' hidden-item' : '')}
      draggable onDragStart={e => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDrag(null)} onDragOver={e => { e.preventDefault(); if (drag !== null && drag !== i) { move('projects', drag, i); setDrag(i); } }}>
      <div className="video-summary">
        <GripVertical className="grip" size={18} aria-hidden />
        <button className={'thumb ' + (p.orientation === 'vertical' || (!p.orientation && p.category === 'short') ? 'tall' : '')} onClick={() => p.videoUrl && setCover({ index: i, src: p.videoSd || p.videoUrl })} title="Change cover">{p.poster ? <img src={p.poster} alt="" /> : <Film size={20} />}<span><Camera size={13} /></span></button>
        <div className="video-meta" onClick={() => setOpen(open === p.id ? null : p.id)}><strong>{p.title || 'Untitled'}</strong><small><b>{p.type}</b> · {cats.find((c: Any) => c.id === p.category)?.label || '—'} · {p.duration || '—'}{p.client ? ` · ${p.client}` : ''}</small>
          {upload?.id === p.id && <div className="progress"><i style={{ width: `${Math.round(upload.p * 100)}%` }} /><span>Uploading {Math.round(upload.p * 100)}%</span></div>}</div>
        <button className="icon-button" title={p.visible === false ? 'Hidden on the site' : 'Shown on the site'} onClick={() => set(`projects.${i}.visible`, p.visible === false)}>{p.visible === false ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        {tools('projects', i, 'video')}
        <button className="icon-button" aria-label="Edit details" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? <ChevronUp size={17} /> : <ChevronDown size={17} />}</button>
      </div>
      {open === p.id && <div className="item-content"><div className="form-grid">
        {field(`projects.${i}.title`, 'Title', 'text', 'Not shown on the card. Used for screen readers, Google and AI search.')}
        {field(`projects.${i}.type`, 'Badge', 'text', 'The small label on the video, e.g. “Paid ad”, “Cold open”.')}
        {field(`projects.${i}.category`, 'Tab', 'select', '', cats.map((c: Any) => [c.id, c.label] as [string, string]))}
        {field(`projects.${i}.client`, 'Client', 'text', 'Optional. Used for search, not shown on the card.')}
        {field(`projects.${i}.duration`, 'Length', 'text', 'Filled in from the file, e.g. 0:45.')}
        {field(`projects.${i}.orientation`, 'Shape', 'select', '', [['', 'Automatic'], ['vertical', 'Vertical (9:16)'], ['wide', 'Wide (16:9)']])}
        <div className="field full"><span>Video file</span><div className="button-row">
          <label className="secondary small"><Upload size={14} />Replace video<input hidden type="file" accept="video/mp4,video/quicktime,video/webm" onChange={e => { const f = e.target.files?.[0]; if (f) replaceVideo(i, f); e.target.value = ''; }} /></label>
          <button className="secondary small" disabled={!p.videoUrl} onClick={() => setCover({ index: i, src: p.videoSd || p.videoUrl })}><Camera size={14} />Choose cover frame</button>
          {p.videoUrl && <a className="secondary small" href={p.videoUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} />Open file</a>}
        </div><small>Tip: export at 1080p, H.264, around 6–8 Mbps. Smaller files start faster on phones.</small></div>
        <details className="advanced full"><summary>Advanced links</summary><div className="form-grid">{field(`projects.${i}.videoUrl`, 'Video (desktop)')}{field(`projects.${i}.videoSd`, 'Video (phones)', 'text', 'A lighter 720p file, if you have one.')}{field(`projects.${i}.preview`, 'Hover preview clip')}{field(`projects.${i}.poster`, 'Cover image')}{field(`projects.${i}.date`, 'Date', 'text', 'YYYY-MM-DD, optional.')}</div></details>
      </div></div>}
    </article>)}
  </>;

  // ---- Page text: every editable line on the page, grouped by section.
  const SECTION_NAMES: Record<string, string> = { top: 'Hero', about: 'About', work: 'Work', process: 'How I work', pricing: 'Pricing', reviews: 'Reviews', faq: 'FAQ', contact: 'Contact' };
  const sectionsCard = <section className="card"><h2>Sections on the site</h2><p className="card-copy">Switch a section off to hide it, along with its menu and footer links. Its text stays saved here for when you turn it back on.</p><div className="toggle-grid">{Object.keys(SECTION_NAMES).map(id => field('sections.' + id, SECTION_NAMES[id], 'checkbox'))}</div></section>;
  const textPage = Object.entries(GROUPS).map(([g, label]) => <section className="card" key={g}><h2>{label}</h2><div className="form-grid">
    {(catalog as Any[]).filter(c => c.group === g).map(c => <label className="field full" key={c.key}><span>{c.value.length > 60 ? c.value.slice(0, 60) + '…' : c.value}</span>
      <textarea rows={c.value.length > 70 || c.value.includes('\n') ? 3 : 1} value={draft.copy?.[c.key] ?? c.value} onChange={e => set('copy.' + c.key, e.target.value)} />
      {draft.copy?.[c.key] !== undefined && draft.copy[c.key] !== c.value && <button className="text-button" onClick={() => setDraft((d: Any) => { const copy = { ...d.copy }; delete copy[c.key]; return { ...d, copy }; })}>Reset to original</button>}</label>)}
  </div>{g === 'hero' && <p className="help-note">New lines in the headline start a new line on the site.</p>}</section>);

  const reviewsPage = <>{draft.testimonials.map((r: Any, i: number) => <section className="card" key={i}><div className="card-heading"><h2>{r.name || 'Client'}</h2>{tools('testimonials', i, 'review')}</div><div className="form-grid">
    {field(`testimonials.${i}.name`, 'Name')}{field(`testimonials.${i}.role`, 'Role or company')}{field(`testimonials.${i}.platform`, 'Sent on', 'select', '', PLATFORMS)}{imageField(`testimonials.${i}.avatar`, 'Photo')}{field(`testimonials.${i}.text`, 'What they said', 'textarea')}</div></section>)}
    <button className="primary" onClick={() => set('testimonials', [...draft.testimonials, { name: 'Client name', role: '', avatar: '', platform: 'WhatsApp', text: 'Their words here.' }])}><Plus size={16} />Add a review</button></>;

  const faqPage = <>{draft.faq.map((f: Any, i: number) => <section className="card" key={i}><div className="card-heading"><h2>Question {i + 1}</h2>{tools('faq', i, 'question')}</div><div className="form-grid">{field(`faq.${i}.question`, 'Question', 'textarea')}{field(`faq.${i}.answer`, 'Answer', 'textarea')}</div></section>)}
    <button className="primary" onClick={() => set('faq', [...draft.faq, { question: 'New question?', answer: 'Answer.' }])}><Plus size={16} />Add a question</button></>;

  const profilePage = <>
    <section className="card"><h2>Numbers in the About section</h2>{(draft.stats || []).map((_: Any, i: number) => <div className="compact-row" key={i}>{field(`stats.${i}.value`, 'Number', 'number')}{field(`stats.${i}.suffix`, 'After it', 'text', 'e.g. +')}{field(`stats.${i}.label`, 'Label')}</div>)}</section>
    <section className="card"><h2>Google & social preview</h2><div className="form-grid">{field('name', 'Your name')}{field('seo.title', 'Page title', 'text', `${(draft.seo.title || '').length}/60 characters. Shown as the blue link on Google.`)}{field('seo.description', 'Description', 'textarea', `${(draft.seo.description || '').length}/155 characters. The grey text under the link.`)}{imageField('seo.image', 'Share image', '1200 × 630. Shown when the link is shared on WhatsApp, Facebook, X.')}{field('seo.googleVerification', 'Google Search Console code', 'text', 'Only the code from the HTML tag option, e.g. aBc123…')}{field('seo.bingVerification', 'Bing Webmaster code', 'text', 'Only the code from the meta tag option.')}</div></section>
    <section className="card"><h2>What AI assistants learn about you</h2><p className="card-copy">ChatGPT, Claude, Gemini and Perplexity read this from your site (structured data and /llms.txt). Write it plainly, like a short bio someone else wrote about you.</p><div className="form-grid">{field('about.jobTitle', 'Job title')}{field('about.location', 'Based in')}{field('about.bio', 'Bio', 'textarea')}
      <label className="field full"><span>Skills and tools (comma separated)</span><input value={(draft.about.skills || []).join(', ')} onChange={e => set('about.skills', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} /></label>
      <label className="field full"><span>Other profiles (one link per line)</span><textarea rows={3} value={(draft.about.sameAs || []).join('\n')} onChange={e => set('about.sameAs', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))} /><small>Upwork, Fiverr, LinkedIn, YouTube, Behance… Each one helps search engines connect them to you.</small></label></div></section>
  </>;

  const contactPage = <><section className="card"><h2>Links</h2><div className="form-grid">{field('whatsappUrl', 'WhatsApp link', 'text', 'https://api.whatsapp.com/send?phone=…')}{field('bookingUrl', 'Calendly link')}{field('instagramUrl', 'Instagram')}{field('xUrl', 'X')}{field('facebookUrl', 'Facebook')}</div></section>
    <section className="card"><h2>Booking</h2><div className="form-grid">{field('booking.duration', 'Call length (minutes)', 'number')}{field('booking.location', 'Call platform')}{field('booking.hours', 'Hours you reply')}{field('booking.timezone', 'Time zone')}{field('labels.call', 'Booking button text')}</div></section></>;

  const designPage = <><section className="card"><h2>Colours & type</h2><div className="form-grid">{field('appearance.accent', 'Accent colour', 'color')}{field('appearance.background', 'Background', 'color')}{field('appearance.font', 'Typeface', 'select', '', ['Manrope', 'DM Sans', 'Space Grotesk', 'Outfit'])}{field('appearance.roundness', 'Corners', 'select', '', ['soft', 'balanced', 'sharp'])}{field('appearance.spacing', 'Spacing', 'select', '', ['comfortable', 'compact'])}{field('appearance.motion', 'Animations', 'checkbox')}</div>
    <div className="theme-presets">{[['Bright blue', '#1f6fff', '#f5f8ff'], ['Ocean', '#0a84ff', '#f3f8fd'], ['Indigo', '#4f46e5', '#f6f6fd'], ['Forest', '#2f8a5b', '#f4f8f5']].map(([n, a, b]) => <button key={n} onClick={() => { set('appearance.accent', a); set('appearance.background', b); }}><i style={{ background: a }} />{n}</button>)}</div></section>
    </>;

  const pipPage = <section className="card"><h2>Pip, the price helper</h2><div className="form-grid">{field('pet.enabled', 'Show Pip', 'checkbox')}{field('pet.autoHint', 'Show the little invite bubble once', 'checkbox')}{field('pet.name', 'Name')}{field('pet.hint', 'Invite bubble text')}{field('pet.intro', 'First message', 'textarea')}</div></section>;

  const mediaPage = <section className="card"><div className="card-heading"><h2>Uploaded files</h2><label className="secondary small"><Upload size={14} />Upload image<input hidden type="file" accept="image/*" onChange={e => { const f = e.target.files?.[0]; if (f) run('Uploading', async () => { await uploadSmall(f, f.name); setMedia(await api('media')); }); e.target.value = ''; }} /></label></div>
    <div className="media-grid">{media.map(m => <article className="media-card" key={m.id}>{m.mime.startsWith('image/') ? <img src={m.url} alt="" loading="lazy" /> : <div className="media-video"><Film size={28} /></div>}<strong title={m.name}>{m.name}</strong><small>{(m.size / 1048576).toFixed(1)} MB · {when(m.created_at)}</small><div className="button-row"><button className="text-button" onClick={() => { navigator.clipboard.writeText(location.origin + m.url); setNotice('Link copied.'); }}>Copy link</button><button className="icon-button" aria-label="Delete file" onClick={() => setConfirm({ title: 'Delete this file for good?', text: `${m.name} will be deleted from storage. This can’t be undone.`, action: () => run('Deleting', async () => { await api('media/delete', 'POST', { id: m.id }); setMedia(await api('media')); setNotice('File deleted.'); }) })}><Trash2 size={14} /></button></div></article>)}</div>
    {!media.length && <p className="empty">Nothing uploaded yet. Videos you upload in the Videos tab show up here too.</p>}</section>;

  const exportBackup = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'tanzib-portfolio-v2', exportedAt: new Date().toISOString(), content: draft }, null, 2)], { type: 'application/json' })); a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  const importBackup = async (f: File) => { try { const d = JSON.parse(await f.text()), c = d.content || d; if (!c.name || !Array.isArray(c.projects)) throw new Error('This file isn’t a portfolio backup.'); setConfirm({ title: 'Load this backup into your draft?', text: 'Your live site changes only when you publish.', action: () => setDraft(c) }); } catch (e) { setError(e instanceof Error ? e.message : 'Could not read that file.'); } };
  const historyPage = <><section className="card"><h2>Backup</h2><p className="card-copy">Download everything as one file, or load a file you saved before.</p><div className="button-row"><button className="secondary" onClick={exportBackup}><Download size={15} />Download backup</button><button className="secondary" onClick={() => importRef.current?.click()}><Upload size={15} />Load a backup</button></div><input hidden ref={importRef} type="file" accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} /></section>
    <section className="card"><h2>Earlier versions</h2><p className="card-copy">Each publish keeps the version it replaced. Restoring puts it in your draft so you can check it first.</p>{versions.map(v => <div className="history-row" key={v.id}><span><strong>{v.label}</strong><small>{when(v.created_at)}</small></span><button className="secondary small" onClick={() => setConfirm({ title: 'Restore this version into your draft?', text: 'Your current draft is replaced. The live site stays the same until you publish.', action: () => run('Restoring', async () => { await api('restore', 'POST', { id: v.id, revision }); await load(); setNotice('Restored into your draft.'); }) })}><RotateCcw size={14} />Restore</button></div>)}{!versions.length && <p className="empty">Your first publish creates the first restore point.</p>}</section></>;

  const current = TABS.find(t => t[0] === tab) || TABS[0];
  const visitorsPage = <Visitors stats={stats} days={days} setDays={setDays} projects={draft.projects} />;
  const pages: Record<string, Any> = { visitors: visitorsPage, videos: videosPage, text: <>{sectionsCard}{textPage}</>, reviews: reviewsPage, faq: faqPage, profile: profilePage, contact: contactPage, design: designPage, pip: pipPage, media: mediaPage, history: historyPage };
  return <div className="admin-shell">
    <aside className={'admin-sidebar' + (nav ? ' open' : '')}><a className="admin-brand" href="/" target="_blank" rel="noreferrer"><span>t.</span><div>{draft.name}<small>Site manager</small></div></a>
      <nav>{TABS.map(([id, label, Icon]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setNav(false); scrollTo(0, 0); }}><Icon size={17} />{label}{id === 'videos' && <b>{draft.projects.length}</b>}</button>)}</nav>
      <div className="sidebar-bottom"><a href="/" target="_blank" rel="noreferrer"><ArrowUpRight size={15} />Open the live site</a><a href="/admin/" onClick={e => { e.preventDefault(); fetch('/api/admin/logout', { method: 'POST' }).then(() => location.reload()); }}>Sign out</a><p>Last published {when(publishedAt)}</p></div></aside>
    {nav && <div className="nav-scrim" onClick={() => setNav(false)} />}
    <div className="admin-main">
      <header className="admin-topbar"><button className="mobile-menu-button" aria-label="Menu" onClick={() => setNav(!nav)}><Menu size={20} /></button><strong className="crumb">{current[1]}</strong>
        <span className="save-state"><i className={dirty ? 'dirty' : unpublished ? 'draft' : ''} />{dirty ? 'Unsaved' : unpublished ? 'Draft not live' : 'Live'}</span>
        <button className="secondary" onClick={preview} title="Save and open a preview"><Eye size={15} /><span>Preview</span></button>
        <button className="secondary" disabled={!!busy || !dirty} onClick={() => run('Saving', async () => { await save(); setNotice('Draft saved. The live site is unchanged.'); })}><Save size={15} /><span>Save</span></button>
        <button className="primary" disabled={!!busy || !unpublished || !!upload} onClick={publish}>{busy === 'Publishing' ? <Loader2 size={15} className="spin" /> : <Globe size={15} />}<span>Publish</span></button></header>
      <main className="admin-content">
        {error && <div className="error-banner" role="alert"><span>{error}</span><button aria-label="Dismiss" onClick={() => setError('')}><X size={16} /></button></div>}
        {pages[current[0]]}
      </main>
    </div>
    {notice && <div className="admin-toast" role="status"><Check size={17} />{notice}</div>}
    {cover && <CoverPicker src={cover.src} onClose={() => setCover(null)} onPick={blob => run('Saving cover', async () => { const m = await uploadSmall(blob, `${draft.projects[cover.index]?.id || 'cover'}-cover.webp`); set(`projects.${cover.index}.poster`, m.url); setCover(null); setNotice('Cover updated. Publish when you’re ready.'); })} busy={busy === 'Saving cover'} />}
    {confirm && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true"><h2>{confirm.title}</h2><p>{confirm.text}</p><div className="button-row"><button className="secondary" onClick={() => setConfirm(null)}>Cancel</button><button className="primary" onClick={() => { confirm.action(); setConfirm(null); }}>Continue</button></div></section></div>}
  </div>;
}

// Scrub to any frame and save it as the cover (WebP, max 1280 px).
function CoverPicker({ src, onPick, onClose, busy }: { src: string; onPick: (b: Blob) => void; onClose: () => void; busy: boolean }) {
  const v = useRef<HTMLVideoElement>(null), [t, setT] = useState(0), [d, setD] = useState(0), [err, setErr] = useState('');
  const grab = () => {
    const el = v.current!; const k = Math.min(1, 1280 / Math.max(el.videoWidth, el.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(el.videoWidth * k); c.height = Math.round(el.videoHeight * k);
    try { c.getContext('2d')!.drawImage(el, 0, 0, c.width, c.height); c.toBlob(b => b ? onPick(b) : setErr('Could not read this frame.'), 'image/webp', .82); }
    catch { setErr('This video is stored somewhere that blocks frame capture. Upload it again from the Videos tab.'); }
  };
  return <div className="modal-backdrop" onClick={onClose}><section className="modal cover-modal" role="dialog" aria-modal="true" aria-label="Choose a cover frame" onClick={e => e.stopPropagation()}>
    <div className="card-heading"><h2>Choose the cover</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
    <video ref={v} src={src} crossOrigin="anonymous" muted playsInline preload="auto" onLoadedMetadata={e => { setD(e.currentTarget.duration); e.currentTarget.currentTime = Math.min(1, e.currentTarget.duration / 4); }} onTimeUpdate={e => setT(e.currentTarget.currentTime)} onError={() => setErr('This video could not be loaded.')} />
    <input type="range" min={0} max={d || 1} step={0.04} value={t} onChange={e => { v.current!.currentTime = Number(e.target.value); }} aria-label="Frame" />
    <div className="button-row"><small>{mmss(t)} / {mmss(d)}</small><button className="secondary small" onClick={() => v.current && (v.current.currentTime = Math.max(0, t - 1 / 25))}>‹ Frame</button><button className="secondary small" onClick={() => v.current && (v.current.currentTime = t + 1 / 25)}>Frame ›</button><button className="primary" disabled={busy || !d} onClick={grab}>{busy ? <Loader2 size={15} className="spin" /> : <Check size={15} />}Use this frame</button></div>
    {err && <p className="error-text">{err}</p>}
  </section></div>;
}

// ---- Visitors: anonymous stats from src/track.js (no cookies, no IPs).
const secs = (s: number) => s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`;
const median = (a: number[]) => { const b = a.filter(n => n > 0).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
const count = (items: string[]) => Object.entries(items.reduce((m: Record<string, number>, k) => (m[k] = (m[k] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
const ACT: Record<string, string> = { 'book-call': 'Book a call', whatsapp: 'WhatsApp' };
function Visitors({ stats, days, setDays, projects }: { stats: Any; days: number; setDays: (n: number) => void; projects: Any[] }) {
  const range = <div className="chips">{[[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']].map(([n, l]) => <button key={n} className={days === n ? 'on' : ''} onClick={() => setDays(n as number)}>{l}</button>)}</div>;
  if (!stats) return <section className="card">{range}<p className="empty"><Loader2 size={16} className="spin" /> Loading…</p></section>;
  const rows: Any[] = stats.rows, title = (id: string) => projects.find(p => p.id === id)?.title || id;
  const label = (a: string) => ACT[a] || (a.startsWith('video:') ? '▶ ' + title(a.slice(6)) : a.replace(/^(\w+):/, (_, k) => ({ social: '', menu: 'Menu → ', link: '↗ ' } as Any)[k] ?? k + ': '));
  const acts = rows.flatMap(r => r.acts.map((x: Any) => x.a));
  const n = (a: string) => rows.filter(r => r.acts.some((x: Any) => x.a === a)).length;
  const bars = (head: string, list: [string, number][], empty = 'Nothing yet.') => <section className="card"><h2>{head}</h2>{list.length ? <div className="st-bars">{list.slice(0, 8).map(([k, v]) => <div key={k}><span title={k}>{k}</span><i style={{ width: `${Math.max(4, v / list[0][1] * 100)}%` }} /><b>{v}</b></div>)}</div> : <p className="empty">{empty}</p>}</section>;
  const lcp = median(rows.map(r => r.lcp)), withErr = rows.filter(r => r.errs.length);
  return <>
    <section className="card"><div className="card-heading"><h2>Who visited your site</h2>{range}</div>
      <p className="card-copy">Anonymous: no names, no cookies, no IP addresses. Your own visits while signed in here are not counted. Kept for 180 days.</p>
      <div className="st-kpis">{[['Visits', rows.length], ['Avg. time on site', secs(rows.reduce((a, r) => a + (r.active || 0), 0) / (rows.length || 1))], ['Clicked Book a call', n('book-call')], ['Clicked WhatsApp', n('whatsapp')], ['Played a video', rows.filter(r => r.acts.some((x: Any) => x.a.startsWith('video:'))).length], ['Page ready in', lcp ? (lcp / 1000).toFixed(1) + 's' : '—'], ['Visits with errors', withErr.length]].map(([k, v]) => <div key={k as string}><b>{v}</b><small>{k}</small></div>)}</div>
      {lcp > 2500 && <p className="help-note">Google wants the page ready in under 2.5 s. Most visitors waited longer: check the slow visits below.</p>}</section>
    <div className="st-grid">
      {bars('Where they came from', count(rows.map(r => r.source || r.ref || 'Direct / typed the link')))}
      {bars('Countries', count(rows.map(r => r.country ? new Intl.DisplayNames(['en'], { type: 'region' }).of(r.country) || r.country : 'Unknown')))}
      {bars('Devices', count(rows.map(r => `${r.device} · ${r.os} · ${r.browser}`)))}
      {bars('What they clicked', count(acts.map(label)))}
      {bars('How far they scrolled', count(rows.map(r => r.scroll >= 90 ? 'To the end' : r.scroll >= 50 ? 'Past halfway' : r.scroll >= 15 ? 'A little' : 'Not at all')))}
      {bars('Errors they hit', count(withErr.flatMap(r => r.errs)), 'No errors. 👍')}
    </div>
    <section className="card"><h2>Latest visits</h2>{rows.length ? <div className="st-table"><table><thead><tr><th>When</th><th>From</th><th>Device</th><th>Came from</th><th>Time</th><th>Scrolled</th><th>Ready in</th><th>What they did</th></tr></thead><tbody>
      {rows.slice(0, 150).map(r => <tr key={r.id} className={r.errs.length ? 'st-err' : ''} title={r.errs.join('\n')}><td>{when(new Date(r.ts).toISOString())}</td><td>{[r.city, r.country].filter(Boolean).join(', ') || '—'}</td><td>{r.device} · {r.browser}</td><td>{r.source || r.ref || 'Direct'}{r.path !== '/' ? ` → ${r.path}` : ''}</td><td>{secs(r.active || 0)}</td><td>{r.scroll || 0}%</td><td>{r.lcp ? (r.lcp / 1000).toFixed(1) + 's' : '—'}</td><td>{r.acts.filter((x: Any) => !x.a.startsWith('menu:')).map((x: Any) => label(x.a)).join(', ') || '—'}{r.errs.length ? ` · ⚠ ${r.errs.length} error${r.errs.length > 1 ? 's' : ''}` : ''}</td></tr>)}
    </tbody></table></div> : <p className="empty">No visits in this period yet.</p>}</section>
  </>;
}
