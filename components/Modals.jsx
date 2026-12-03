'use client';
// Consultation request form and doctor profile. Both are rendered once, from the layout.
import { useState } from 'react';
import { useApp } from '../lib/store';
import { rate } from '../lib/data';
import { btn, btn2, inp, h2, Modal, Status, Avatar } from './ui';

export function RequestModal() {
  const { modalDoc, setModalDoc, doctors, searched, sendRequest } = useApp();
  const [msg, setMsg] = useState('');
  const [slot, setSlot] = useState('This week');
  if (!modalDoc || !doctors[modalDoc]) return null;
  const submit = (e) => { e.preventDefault(); sendRequest({ doc: modalDoc, msg, slot }); setMsg(''); setSlot('This week'); };
  return (
    <Modal title="Request consultation" onClose={() => setModalDoc(null)}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-3"><Avatar name={doctors[modalDoc].name} size="h-12 w-12 text-lg" /><h2 className={h2}>Ask {doctors[modalDoc].name} for a consultation</h2></div>
        <p className="text-sm text-ink-soft">{searched?.length ? `Your symptoms will be shared: ${searched.join(', ')}.` : 'No symptoms selected. Search first to share them.'} Your name is not shared.</p>
        <textarea autoFocus aria-label="Message" rows={3} className={inp} placeholder="Anything the doctor should know (optional)" value={msg} onChange={(e) => setMsg(e.target.value)} />
        <select aria-label="Preferred time" className={inp} value={slot} onChange={(e) => setSlot(e.target.value)}><option>This week</option><option>Next week</option><option>Anytime</option></select>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setModalDoc(null)} className={btn2}>Cancel</button>
          <button className={btn}>Send request</button>
        </div>
      </form>
    </Modal>
  );
}

export function ProfileModal() {
  const { profileDoc, setProfileDoc, setModalDoc, doctors, cases } = useApp();
  const d = profileDoc && doctors[profileDoc];
  if (!d) return null;
  const mine = cases.filter((x) => x.doc === d.id);
  const byCond = {};
  mine.forEach((x) => (byCond[x.cond] ||= []).push(x));
  return (
    <Modal title="Doctor profile" onClose={() => setProfileDoc(null)}>
      <div className="space-y-3 text-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3"><Avatar name={d.name} size="h-14 w-14 text-xl" /><div><h2 className={h2}>{d.name}</h2><p className="text-ink-soft">{d.spec}, {d.city}</p></div></div>
          <Status s={d.status} />
        </div>
        <p>Licence {d.licence}. {d.accepting ? 'Accepting new patients.' : 'Not accepting new patients right now.'}</p>
        <div>
          <p className="mb-1 font-medium">Cases shared ({mine.length})</p>
          {mine.length === 0 && <p className="text-ink-soft">None yet.</p>}
          {Object.entries(byCond).map(([c, l]) => <p key={c}>{c}: {l.length} {l.length === 1 ? 'case' : 'cases'}, {rate(l)}% weighted improvement</p>)}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={() => setProfileDoc(null)} className={btn2}>Close</button>
          <button disabled={!d.accepting || d.status !== 'verified'} onClick={() => { setProfileDoc(null); setModalDoc(d.id); }} className={btn}>Request consultation</button>
        </div>
      </div>
    </Modal>
  );
}

export function AuthModal() {
  const { authModal, setAuthModal, login, register } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('patient');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!authModal) return null;
  const isRegister = authModal === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) {
        await register({ name, email, password, role });
      } else {
        await login({ email, password });
      }
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={isRegister ? 'Sign up' : 'Sign in'} onClose={() => { setError(''); setAuthModal(null); }}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex gap-1 rounded-full bg-mist p-1" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            onClick={() => { setError(''); setAuthModal('login'); }}
            className={`pop min-h-10 flex-1 rounded-full px-3 text-sm font-semibold ${!isRegister ? 'bg-brand text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            onClick={() => { setError(''); setAuthModal('register'); }}
            className={`pop min-h-10 flex-1 rounded-full px-3 text-sm font-semibold ${isRegister ? 'bg-brand text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            Sign up
          </button>
        </div>
        <h2 className={h2}>{isRegister ? 'Create an optional account' : 'Sign in'}</h2>
        <p className="text-sm text-ink-soft">
          {isRegister
            ? 'Save your journal, messages, and requests across devices. Anything from this session moves with you.'
            : 'Optional — access your saved journal, requests, and messages across devices.'}
        </p>
        {isRegister && (
          <input autoFocus aria-label="Full name" className={inp} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
        )}
        <input autoFocus={!isRegister} type="email" aria-label="Email" className={inp} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" aria-label="Password" className={inp} placeholder="Password (min 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {isRegister && (
          <select aria-label="Account type" className={inp} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
          </select>
        )}
        {error && <p className="rounded-xl bg-coral px-3 py-2 text-sm font-medium text-coral-ink" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => { setError(''); setAuthModal(isRegister ? 'login' : 'register'); }}
            className="min-h-10 text-sm font-semibold text-brand underline decoration-2 underline-offset-4"
          >
            {isRegister ? 'Already have an account? Sign in' : 'New here? Create account'}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setError(''); setAuthModal(null); }} className={btn2}>Cancel</button>
            <button disabled={busy} className={btn}>{busy ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
