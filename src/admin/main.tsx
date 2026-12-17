import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import Dashboard from './dashboard';
import './admin.css';

function App() {
  const [ok, setOk] = useState<boolean | null>(null), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/admin/session').then(r => r.json()).then(d => setOk(!!d.ok)).catch(() => setOk(false)); }, []);
  if (ok === null) return <main className="admin-loading"><div className="login-mark">t.</div></main>;
  if (ok) return <Dashboard />;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Sign in failed.');
      setOk(true);
    } catch (x) { setErr(x instanceof Error ? x.message : 'Sign in failed.'); } finally { setBusy(false); }
  };
  return <main className="admin-login"><div className="login-mark">t.</div><h1>Sign in</h1><p>Manage your videos, text and reviews.</p>
    <form onSubmit={submit} style={{ display: 'grid', gap: 10, width: 'min(320px,100%)' }}>
      <input type="password" autoFocus autoComplete="current-password" placeholder="Admin password" value={pw} onChange={e => setPw(e.target.value)} />
      <button className="primary" disabled={busy || !pw} >{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    {err && <p role="alert" style={{ color: '#c0392b' }}>{err}</p>}
    <a href="/">Back to the site ↗</a></main>;
}
createRoot(document.getElementById('root')!).render(<App />);
