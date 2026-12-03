'use client';
// Top bar (desktop), bottom tab bar (phones), and the "your search" strip.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { Avatar } from './ui';
import Bell from './Bell';

function DarkToggle() {
  const { dark, toggleDark } = useApp();
  return (
    <button
      onClick={toggleDark}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-md text-ink-soft hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {dark ? (
        /* Sun icon */
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="5" /><line x1="12" y1="2" x2="12" y2="4" /><line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="2" y1="12" x2="4" y2="12" /><line x1="20" y1="12" x2="22" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      ) : (
        /* Moon icon */
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

const PATHS = {
  find: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  journal: <><path d="M6 4h11a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  messages: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />,
  doctors: <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" />,
  requests: <><path d="M5 13 7 5h10l2 8v6H5z" /><path d="M5 13h4l1.5 3h3L15 13h4" /></>,
  cases: <><path d="M9 4h6v3H9z" /><path d="M7 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1" /><path d="M9 12h6M9 16h4" /></>,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></>,
};
const Icon = ({ name, size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

const PATIENT = [['find', 'Find', 'find'], ['journal', 'Journal', 'journal'], ['messages', 'Messages', 'messages'], ['doctors', 'Doctors', 'doctors']];
const DOCTOR = [['d/requests', 'Requests', 'requests'], ['d/cases', 'Cases', 'cases'], ['d/profile', 'Profile', 'profile']];

function useNav() {
  const { route, mode, unread, requests, me } = useApp();
  const unreadCount = Object.values(unread).filter(Boolean).length + requests.filter((r) => r.status !== 'pending' && r.seen === false).length;
  const pending = requests.filter((r) => r.doc === me && r.status === 'pending').length;
  const items = mode === 'doctor' ? DOCTOR : PATIENT;
  const active = (id) => route === id || (id === 'find' && (route === 'insights' || route === 'share'));
  const badge = (id) => (id === 'messages' ? unreadCount : id === 'd/requests' ? pending : 0);
  return { items, active, badge };
}

const Badge = ({ n }) => n > 0 ? <span className="bounce-in ml-1.5 min-w-5 rounded-full bg-hl px-1.5 text-center text-xs font-bold text-ink" aria-label={`${n} new`}>{n}</span> : null;

// Heart-in-a-bubble mark: two people, one conversation.
const Mark = () => (
  <span aria-hidden="true" className="wiggle inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-white shadow-[0_2px_0_0_var(--color-brand-dark)]">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 20.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z" /></svg>
  </span>
);

function AccountMenu() {
  const { user, setAuthModal, logout } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!user) {
    return (
      <>
        <button onClick={() => setAuthModal('login')} className="hidden min-h-11 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-ink-soft hover:text-ink lg:block">Sign in</button>
        <button onClick={() => setAuthModal('register')} className="pop min-h-10 whitespace-nowrap rounded-full bg-hl px-4 text-sm font-bold text-ink hover:-translate-y-px">Sign up</button>
      </>
    );
  }
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="pop inline-flex h-11 items-center rounded-full pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"><Avatar name={user.name} size="h-9 w-9 text-sm" /></button>
      {open && (
        <div className="slide-up absolute right-0 z-30 mt-2 w-56 rounded-2xl border p-2 shadow-xl" style={{ background: 'var(--surface)', borderColor: 'var(--rule)' }}>
          <p className="truncate px-3 py-1.5 text-sm font-semibold">{user.name}</p>
          <p className="truncate px-3 pb-2 text-xs text-ink-soft">{user.email}</p>
          <button onClick={() => { setOpen(false); logout(); }} className="min-h-10 w-full rounded-xl px-3 text-left text-sm font-semibold hover:bg-tint">Sign out</button>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const { mode, go } = useApp();
  const { items, active, badge } = useNav();
  const seg = (on) => `pop min-h-9 rounded-full px-3 text-sm font-semibold ${on ? 'bg-brand text-white' : 'text-ink-soft hover:text-ink'}`;
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-mist/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <button onClick={() => go(mode === 'doctor' ? 'd/requests' : 'find')} aria-label="Humraahi home" className="inline-flex min-h-11 items-center gap-2 font-serif text-2xl text-ink"><Mark /><span className="hidden min-[400px]:inline">Humraahi</span></button>
        <nav aria-label="Main" className="ml-3 hidden gap-1 md:flex">
          {items.map(([id, label, icon]) => (
            <button key={id} onClick={() => go(id)} aria-current={active(id) ? 'page' : undefined}
              className={`pop inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ${active(id) ? 'bg-tint text-brand' : 'text-ink-soft hover:bg-tint/60 hover:text-ink'}`}>
              <Icon name={icon} size={18} />{label}<Badge n={badge(id)} />
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <div role="group" aria-label="View as" className="flex rounded-full bg-tint p-0.5">
            <button onClick={() => mode === 'doctor' && go('find')} aria-pressed={mode !== 'doctor'} className={seg(mode !== 'doctor')}>Patient</button>
            <button onClick={() => mode !== 'doctor' && go('d/requests')} aria-pressed={mode === 'doctor'} className={seg(mode === 'doctor')}>Doctor</button>
          </div>
          <AccountMenu />
          <DarkToggle />
          <Bell />
        </div>
      </div>
    </header>
  );
}

export function BottomBar() {
  const { go } = useApp();
  const { items, active, badge } = useNav();
  return (
    <nav aria-label="Main (mobile)" className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-mist/95 backdrop-blur md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(([id, label, icon]) => (
          <button key={id} onClick={() => go(id)} aria-current={active(id) ? 'page' : undefined}
            className={`pop relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active(id) ? 'text-brand' : 'text-ink-soft'}`}>
            <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${active(id) ? 'bg-tint' : ''}`}><Icon name={icon} /></span>{label}
            {badge(id) > 0 && <span className="absolute right-[22%] top-1 min-w-5 rounded-full bg-hl px-1 text-center text-xs font-bold text-ink" aria-label={`${badge(id)} new`}>{badge(id)}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}

// Keeps the current search visible on every other screen.
export function SearchStrip() {
  const { route, mode, searched, picked, go } = useApp();
  const list = searched || picked;
  if (route === 'find' || mode === 'doctor' || !list.length) return null;
  return (
    <div className="border-b border-rule bg-mist">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 text-sm">
        <span className="min-w-0 truncate text-ink-soft">Your search: <span className="rounded-full bg-hl px-2.5 py-0.5 font-semibold text-ink">{list.slice(0, 2).join(', ')}{list.length > 2 ? ` and ${list.length - 2} more` : ''}</span></span>
        <button onClick={() => go('find')} className="min-h-10 shrink-0 font-semibold text-brand underline decoration-2 underline-offset-4">Edit search</button>
      </div>
    </div>
  );
}
