'use client';
// Shared class strings and small UI pieces.
import { useEffect, useState } from 'react';
import { SYMPTOMS } from '../lib/data';
import { useApp } from '../lib/store';

export const h1 = 'font-serif text-4xl leading-[1.05] md:text-5xl';
export const h2 = 'font-serif text-2xl leading-snug';
export const inp = 'w-full min-h-11 rounded-xl border-2 border-rule px-3.5 py-2 text-base text-ink placeholder:text-ink-soft/70 transition-colors hover:border-brand/50 focus:border-brand focus:outline-none [background:var(--surface)]';
export const btn = 'pop inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 py-2 text-sm font-semibold text-white shadow-[0_3px_0_0_var(--color-brand-dark)] hover:-translate-y-px hover:bg-brand-dark active:translate-y-0.5 active:shadow-none disabled:translate-y-0 disabled:opacity-40 disabled:shadow-none focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2';
export const btn2 = 'pop inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-brand px-5 py-2 text-sm font-semibold text-brand hover:bg-tint disabled:opacity-40 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand';
export const lnk = 'inline-flex min-h-10 items-center text-sm font-semibold text-brand underline decoration-2 underline-offset-4 hover:text-brand-dark disabled:opacity-40 disabled:no-underline';
export const box = 'rounded-2xl border [border-color:var(--rule)] [background:var(--surface)]';

// Friendly initials avatar. Colour is derived from the name so it stays stable.
const AV = ['bg-tint text-brand', 'bg-mint text-mint-ink', 'bg-coral text-coral-ink', 'bg-sun text-sun-ink'];
export function Avatar({ name = '?', size = 'h-11 w-11 text-base' }) {
  const clean = name.replace(/^(Dr\.?|Prof\.?)\s+/i, '').trim();
  const ini = clean.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const c = AV[[...clean].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV.length];
  return <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full font-serif ${size} ${c}`}>{ini}</span>;
}

export function Chips({ picked, setPicked }) {
  const toggle = (s) => setPicked(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s]);
  return (
    <div className="flex flex-wrap gap-2">
      {SYMPTOMS.map((s) => (
        <button key={s} type="button" onClick={() => toggle(s)} aria-pressed={picked.includes(s)}
          className={`pop inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${picked.includes(s) ? 'border-brand bg-brand text-white' : 'border-rule [background:var(--surface)] text-ink hover:-translate-y-px hover:border-brand hover:bg-tint'}`}>
          {picked.includes(s) && <svg className="bounce-in" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>}
          {s}
        </button>
      ))}
    </div>
  );
}

const STATUS = {
  pending: 'bg-sun text-sun-ink', accepted: 'bg-mint text-mint-ink', verified: 'bg-mint text-mint-ink',
  declined: 'bg-mist text-ink-soft', rejected: 'bg-coral text-coral-ink',
};
export const Status = ({ s }) => <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS[s] || STATUS.declined}`}>{s}</span>;

export function Bar({ pct }) {
  return <div className="h-2.5 overflow-hidden rounded-full bg-tint"><div className="h-2.5 rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>;
}

export const Empty = ({ children }) => <p className="text-ink-soft">{children}</p>;

export function BackLink({ to = 'find', children }) {
  const { go } = useApp();
  return (
    <button onClick={() => go(to)} className={`${lnk} -ml-1 mb-2 gap-1 no-underline hover:underline`}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="slide-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-rule [background:var(--surface)] p-6 shadow-xl sm:rounded-3xl">
        {children}
      </div>
    </div>
  );
}

export function Toast() {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;
  return (
    <div role="status" className="fixed bottom-20 left-1/2 z-40 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-4 bounce-in rounded-full border border-rule px-5 py-3 text-sm font-medium text-ink shadow-xl md:bottom-6 [background:var(--surface)]">
      <span aria-hidden="true" className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-hl text-xs text-ink">✓</span>
      <span>{toast.msg}</span>
      {toast.action && (
        <button onClick={() => { toast.action.fn(); dismissToast(); }} className="min-h-9 font-semibold text-brand underline decoration-2 underline-offset-4">{toast.action.label}</button>
      )}
    </div>
  );
}

// Form state that survives a refresh. `volatile` keys (like consent boxes) always start fresh.
export function useDraft(key, initial, volatile = []) {
  const [v, setV] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`mm-draft-${key}`);
      if (raw) {
        const d = JSON.parse(raw);
        volatile.forEach((k) => { d[k] = initial[k]; });
        setV({ ...initial, ...d });
      }
    } catch {}
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(`mm-draft-${key}`, JSON.stringify(v)); } catch {}
  }, [loaded, key, v]);
  const reset = () => { setV(initial); try { localStorage.removeItem(`mm-draft-${key}`); } catch {} };
  return [v, setV, reset];
}
