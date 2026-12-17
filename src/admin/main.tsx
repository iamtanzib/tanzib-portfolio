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
  return <main className="admin-login"><div className="login-mark">t.</div><h1>Your studio starts here.</h1><p>Enter your admin password to manage content and publish changes.</p>
    <form onSubmit={submit} style={{ display: 'grid', gap: 10, width: 'min(320px,100%)' }}>
      <input type="password" autoFocus autoComplete="current-password" placeholder="Admin password" value={pw} onChange={e => setPw(e.target.value)} style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid #e9e9f0', font: 'inherit' }} />
      <button className="primary" disabled={busy || !pw} style={{ border: 0, cursor: 'pointer' }}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    {err && <p role="alert" style={{ color: '#c0392b' }}>{err}</p>}
    <a href="/">View portfolio ↗</a></main>;
}
createRoot(document.getElementById('root')!).render(<App />);
