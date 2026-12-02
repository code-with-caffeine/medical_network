'use client';
// Global app state backed by MongoDB via Next.js Route Handlers.
// Routing is hash based (#/find, #/d/requests) so Back and deep links work without extra route files.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SEED, SEED_DOCTORS, rank, aliasFor, todayStr, addDays } from './data';

export const ROUTES = ['find', 'journal', 'messages', 'doctors', 'insights', 'share', 'd/requests', 'd/cases', 'd/profile'];
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function AppProvider({ children }) {
  // Persisted in MongoDB
  const [cases, setCases] = useState(SEED);
  const [doctors, setDoctors] = useState(SEED_DOCTORS);
  const [requests, setRequests] = useState([]);
  const [threads, setThreads] = useState({});
  const [threadMeta, setThreadMeta] = useState({});
  const [unread, setUnread] = useState({});
  const [saved, setSaved] = useState([]);
  const [leads, setLeads] = useState({});
  const [journal, setJournal] = useState([]);
  const [reports, setReports] = useState([]);
  const [notes, setNotes] = useState([]);
  const [user, setUser] = useState(null);
  // UI-only state
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState('find');
  const [picked, setPicked] = useState([]);
  const [searched, setSearched] = useState(null);
  const [modalDoc, setModalDoc] = useState(null);
  const [profileDoc, setProfileDoc] = useState(null);
  const [authModal, setAuthModal] = useState(null);
  const [activeThread, setActiveThread] = useState(null);
  const [shareDraft, setShareDraft] = useState(null);
  const [me, setMe] = useState('d1');
  const [toast, setToast] = useState(null);
  const [dark, setDark] = useState(false);
  const toggleDark = () => setDark((d) => !d);

  const live = useRef({ route, activeThread });
  useEffect(() => {
    live.current = { route, activeThread };
  }, [route, activeThread]);
  const pathname = usePathname();

  const applyBootstrap = (d) => {
    if (!d) return;
    if ('user' in d) setUser(d.user ?? null);
    if (d.cases) setCases(d.cases);
    if (d.doctors) setDoctors(d.doctors);
    if (d.requests) setRequests(d.requests);
    if (d.threads) setThreads(d.threads);
    if (d.threadMeta) setThreadMeta(d.threadMeta);
    if (d.unread) setUnread(d.unread);
    if (d.saved) setSaved(d.saved);
    if (d.leads) setLeads(d.leads);
    if (d.journal) setJournal(d.journal);
    if (d.reports) setReports(d.reports);
    if (d.notes) setNotes(d.notes);
    if (Array.isArray(d.picked)) setPicked(d.picked);
    if ('searched' in d) setSearched(d.searched ?? null);
  };

  // Hash routing. Only the main app reads the hash, so /admin does not reset where you were.
  useEffect(() => {
    if (pathname !== '/') return;
    const read = () => {
      const r = window.location.hash.replace(/^#\/?/, '');
      setRoute(ROUTES.includes(r) ? r : 'find');
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [pathname]);
  const go = (r) => { window.location.hash = `#/${r}`; };
  const mode = route.startsWith('d/') ? 'doctor' : 'patient';

  // Dark mode: sync class on <html> and persist UI preference locally
  useEffect(() => {
    const stored = localStorage.getItem('mm-dark');
    if (stored === '1' || (stored === null && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setDark(true);
    }
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('mm-dark', dark ? '1' : '0'); } catch {}
  }, [dark]);

  // Load initial state from MongoDB
  useEffect(() => {
    let active = true;
    api('/api/bootstrap')
      .then((data) => {
        if (active) applyBootstrap(data);
      })
      .catch((err) => {
        console.warn('Failed to load backend bootstrap:', err.message);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  // Poll for incoming peer messages and notifications
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const sync = () => {
      if (document.visibilityState !== 'visible') return;
      api('/api/threads')
        .then((data) => {
          if (cancelled) return;
          if (data.threads) setThreads(data.threads);
          if (data.threadMeta) setThreadMeta(data.threadMeta);
          if (data.notes) setNotes(data.notes);
          if (data.unread) {
            const nextUnread = { ...data.unread };
            const cur = live.current;
            if (cur.route === 'messages' && cur.activeThread && nextUnread[cur.activeThread]) {
              nextUnread[cur.activeThread] = false;
              api(`/api/threads/${cur.activeThread}`, {
                method: 'PATCH',
                body: JSON.stringify({ unread: false }),
              }).catch(() => {});
            }
            setUnread(nextUnread);
          }
        })
        .catch(() => {});
    };
    const intervalMs = route === 'messages' ? 4000 : 12000;
    const id = setInterval(sync, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [ready, route]);

  // Toast with optional action (used for Undo)
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 7000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const notify = (msg, action) => setToast({ msg, action, id: Date.now() });
  const dismissToast = () => setToast(null);

  const hidden = useMemo(() => new Set(reports.filter((r) => r.status === 'open').map((r) => r.caseId)), [reports]);

  const addNote = (text) => {
    const note = { id: Date.now() + Math.random(), text, ts: Date.now(), read: false };
    setNotes((n) => [note, ...n].slice(0, 30));
    api('/api/notes', { method: 'POST', body: JSON.stringify(note) }).catch(() => {});
  };

  const markNotesRead = () => {
    setNotes((n) => n.map((x) => ({ ...x, read: true })));
    api('/api/notes/read', { method: 'POST' }).catch(() => {});
  };

  // ---- Optional Authentication
  const login = async ({ email, password }) => {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    applyBootstrap(data.bootstrap);
    setAuthModal(null);
    notify(`Signed in as ${data.user.name}`);
    return data.user;
  };

  const register = async ({ name, email, password, role = 'patient' }) => {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role }),
    });
    applyBootstrap(data.bootstrap);
    setAuthModal(null);
    notify(`Welcome, ${data.user.name}`);
    return data.user;
  };

  const logout = async () => {
    const data = await api('/api/auth/logout', { method: 'POST' });
    applyBootstrap(data.bootstrap);
    notify('Signed out');
  };

  // ---- Search. count=false is used for live chip toggles so they do not inflate doctor lead counts.
  const search = (list, count = true) => {
    const l = [...new Set(list)];
    setPicked(l);
    if (!l.length) {
      setSearched(null);
      api('/api/search', { method: 'POST', body: JSON.stringify({ symptoms: [], count: false }) }).catch(() => {});
      return;
    }
    setSearched(l);
    if (count) {
      const ids = new Set(rank(l, cases, doctors, hidden).filter((x) => x.src === 'doctor').map((x) => x.doc));
      setLeads((s) => { const n = { ...s }; ids.forEach((id) => (n[id] = (n[id] || 0) + 1)); return n; });
    }
    api('/api/search', { method: 'POST', body: JSON.stringify({ symptoms: l, count }) })
      .then((data) => {
        if (data.leads) setLeads(data.leads);
      })
      .catch(() => {});
  };

  const toggleSave = (id) => {
    setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    api(`/api/cases/${id}/save`, { method: 'POST' })
      .then((data) => {
        if (Array.isArray(data.saved)) setSaved(data.saved);
      })
      .catch(() => {});
  };

  // ---- Consultation requests
  const sendRequest = ({ doc, msg, slot }) => {
    const id = Date.now();
    const ts = id;
    const req = { id, doc, msg: msg.trim(), slot, symptoms: searched || [], status: 'pending', seen: true, ts };
    setRequests((r) => [req, ...r]);
    notify(`Request sent to ${doctors[doc].name}`);
    setModalDoc(null);
    api('/api/requests', { method: 'POST', body: JSON.stringify(req) }).catch(() => {});
  };

  const cancelRequest = (id) => {
    setRequests((r) => r.filter((x) => x.id !== id));
    api(`/api/requests/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const decide = (id, status) => {
    const r = requests.find((x) => x.id === id);
    setRequests((rs) => rs.map((x) => (x.id === id ? { ...x, status, seen: false } : x)));
    if (r) setNotes((n) => [{ id: Date.now() + Math.random(), text: `${doctors[r.doc].name} ${status} your consultation request`, ts: Date.now(), read: false }, ...n].slice(0, 30));
    notify(status === 'accepted' ? 'Request accepted. The patient is notified.' : 'Request declined');
    api(`/api/requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      .then((data) => {
        if (data.note) setNotes((n) => [data.note, ...n.filter((x) => x.text !== data.note.text || Math.abs(x.ts - data.note.ts) > 2000)].slice(0, 30));
      })
      .catch(() => {});
  };

  const markRequestsSeen = () => {
    if (!requests.some((r) => r.seen === false)) return;
    setRequests((rs) => rs.map((r) => ({ ...r, seen: true })));
    api('/api/requests/seen', { method: 'POST' }).catch(() => {});
  };

  // ---- Peer chat (real two-way messaging in MongoDB; sample journeys keep demo replies)
  const selectThread = (threadId) => {
    setActiveThread(threadId);
    setUnread((u) => (u[threadId] ? { ...u, [threadId]: false } : u));
    api(`/api/threads/${threadId}`, { method: 'PATCH', body: JSON.stringify({ unread: false }) }).catch(() => {});
  };

  const openThread = async (caseId) => {
    try {
      const data = await api('/api/threads', {
        method: 'POST',
        body: JSON.stringify({ caseId }),
      });
      if (data.threads) setThreads(data.threads);
      if (data.threadMeta) setThreadMeta(data.threadMeta);
      if (data.unread) setUnread(data.unread);
      selectThread(data.threadId);
      go('messages');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not open conversation');
    }
  };

  const sendMsg = (threadId, text) => {
    const meta = threadMeta[threadId];
    const k = meta ? cases.find((x) => x.id === meta.caseId) : null;
    const msgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ts = Date.now();
    const myMsgCount = (threads[threadId] || []).filter((m) => m.from === 'me').length;

    setThreads((t) => ({ ...t, [threadId]: [...(t[threadId] || []), { id: msgId, from: 'me', text, ts }] }));
    api(`/api/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ id: msgId, text, ts }),
    }).catch((err) => {
      notify(err instanceof Error ? err.message : 'Failed to send message');
    });

    // Only simulate sample replies for fictional seed journeys (no real human owner).
    if (meta && !meta.isRealPeer && k) {
      const replies = [
        `Hi, glad you reached out. ${k.tx.toLowerCase()} ${k.out === 'improved' ? 'made a real difference' : k.out === 'partial' ? 'helped a little' : 'did not do much'} for me.`,
        'It took a few weeks to notice anything. Keeping a daily symptom log helped me and my doctor.',
        'Please check with your own doctor before trying anything. Everyone responds differently.',
      ];
      setTimeout(() => {
        const replyId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const replyText = replies[Math.min(myMsgCount, replies.length - 1)];
        const replyTs = Date.now();
        const viewing = live.current.route === 'messages' && live.current.activeThread === threadId;
        setThreads((t) => ({
          ...t,
          [threadId]: [...(t[threadId] || []), { id: replyId, from: 'peer', text: replyText, ts: replyTs }],
        }));
        if (!viewing) setUnread((u) => ({ ...u, [threadId]: true }));
        api(`/api/threads/${threadId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ id: replyId, demoReply: true, text: replyText, ts: replyTs, unread: !viewing }),
        }).catch(() => {});
        addNote(`${meta.peerAlias} replied to your message`);
      }, 1200);
    }
  };

  // ---- Cases and moderation
  const addCase = (x) => {
    const item = { ts: Date.now(), alias: aliasFor(Date.now()), ...x };
    setCases((cs) => [...cs, item]);
    api('/api/cases', { method: 'POST', body: JSON.stringify(item) }).catch((err) => {
      notify(err.message || 'Could not save case');
    });
  };

  const dropCase = (id) => {
    setCases((cs) => cs.filter((x) => x.id !== id));
    setSaved((s) => s.filter((x) => x !== id));
    api(`/api/cases/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const removeCase = (id, label = 'Removed') => {
    const k = cases.find((x) => x.id === id);
    if (!k) return;
    const wasSaved = saved.includes(id);
    dropCase(id);
    notify(label, {
      label: 'Undo',
      fn: () => {
        setCases((cs) => [...cs, k]);
        if (wasSaved) setSaved((s) => [...s, id]);
        api('/api/cases', { method: 'POST', body: JSON.stringify({ ...k, restoreSaved: wasSaved }) }).catch(() => {});
      },
    });
  };

  const reportCase = (caseId, reason) => {
    const id = Date.now();
    const rep = { id, caseId, reason, status: 'open', ts: id };
    setReports((r) => [rep, ...r]);
    api('/api/reports', { method: 'POST', body: JSON.stringify(rep) }).catch(() => {});
    notify('Reported and hidden from your results.', {
      label: 'Undo',
      fn: () => {
        setReports((r) => r.filter((x) => x.id !== id));
        api(`/api/reports/${id}`, { method: 'DELETE' }).catch(() => {});
      },
    });
  };

  const resolveReport = (rid, verdict) => {
    const r = reports.find((x) => x.id === rid);
    if (!r) return;
    if (verdict === 'remove') {
      setCases((cs) => cs.filter((x) => x.id !== r.caseId));
      setSaved((s) => s.filter((x) => x !== r.caseId));
    }
    setReports((rs) => rs.map((x) => (x.id === rid ? { ...x, status: verdict === 'remove' ? 'upheld' : 'dismissed' } : x)));
    notify(verdict === 'remove' ? 'Journey removed' : 'Report dismissed, journey visible again');
    api(`/api/reports/${rid}`, { method: 'PATCH', body: JSON.stringify({ verdict }) }).catch(() => {});
  };

  // ---- Doctors
  const registerDoctor = ({ name, spec, city, licence }) => {
    const id = `d${Date.now()}`;
    const doc = { id, name: name.trim(), spec: spec.trim(), city: city.trim(), licence: licence.trim(), status: 'pending', accepting: true };
    setDoctors((d) => ({ ...d, [id]: doc }));
    setMe(id);
    notify('Application submitted. An admin will verify your licence.');
    api('/api/doctors', { method: 'POST', body: JSON.stringify(doc) }).catch(() => {});
  };

  const approveDoctor = (id, ok) => {
    const status = ok ? 'verified' : 'rejected';
    setDoctors((d) => ({ ...d, [id]: { ...d[id], status } }));
    setNotes((n) => [{ id: Date.now() + Math.random(), text: `${doctors[id].name}: licence ${status}`, ts: Date.now(), read: false }, ...n].slice(0, 30));
    notify(ok ? 'Doctor verified and now visible to patients' : 'Application rejected');
    api(`/api/doctors/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(() => {});
  };

  const toggleAccepting = (id) => {
    setDoctors((d) => ({ ...d, [id]: { ...d[id], accepting: !d[id].accepting } }));
    api(`/api/doctors/${id}`, { method: 'PATCH', body: JSON.stringify({ toggleAccepting: true }) }).catch(() => {});
  };

  // ---- Journal
  const addJournal = (e) => {
    setJournal((j) => [...j.filter((x) => x.date !== e.date), e]);
    api('/api/journal', { method: 'POST', body: JSON.stringify(e) }).catch(() => {});
  };

  const removeJournal = (id) => {
    const e = journal.find((x) => x.id === id);
    if (!e) return;
    setJournal((j) => j.filter((x) => x.id !== id));
    api(`/api/journal/${id}`, { method: 'DELETE' }).catch(() => {});
    notify('Entry deleted', {
      label: 'Undo',
      fn: () => {
        setJournal((j) => [...j, e]);
        api('/api/journal', { method: 'POST', body: JSON.stringify(e) }).catch(() => {});
      },
    });
  };

  const clearJournal = () => {
    const all = journal;
    setJournal([]);
    api('/api/journal', { method: 'DELETE' }).catch(() => {});
    notify('Journal cleared', {
      label: 'Undo',
      fn: () => {
        setJournal(all);
        api('/api/journal/bulk', { method: 'POST', body: JSON.stringify({ entries: all }) }).catch(() => {});
      },
    });
  };

  const loadSampleJournal = () => {
    const sev = [8, 8, 7, 8, 7, 6, 7, 6, 5, 6, 5, 4, 4, 3];
    const sets = [['fatigue', 'dizzy on standing', 'palpitations'], ['fatigue', 'brain fog'], ['palpitations', 'fatigue']];
    const today = todayStr();
    const entries = sev.map((s, i) => ({
      id: Date.now() + i,
      date: addDays(today, -(13 - i)),
      sev: s,
      sym: sets[i % 3].slice(0, s > 5 ? 3 : 2),
      tx: i >= 4 ? 'Salt + fluids' : '',
      note: '',
    }));
    setJournal(entries);
    api('/api/journal/bulk', { method: 'POST', body: JSON.stringify({ entries }) }).catch(() => {});
    notify('Sample journal loaded');
  };

  const resetDemo = () => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('mm-draft-')).forEach((k) => localStorage.removeItem(k));
    } catch {}
    setCases(SEED); setDoctors(SEED_DOCTORS); setRequests([]); setThreads({}); setThreadMeta({}); setUnread({}); setSaved([]); setLeads({});
    setJournal([]); setReports([]); setNotes([]); setSearched(null); setPicked([]); setActiveThread(null); setMe('d1');
    api('/api/demo/reset', { method: 'POST' })
      .then((data) => applyBootstrap(data))
      .catch(() => {});
    notify('Demo data reset');
  };

  const value = {
    ready, user, authModal, setAuthModal, login, register, logout,
    cases, doctors, requests, threads, threadMeta, unread, saved, leads, journal, reports, notes, hidden,
    route, mode, go, picked, setPicked, searched, modalDoc, setModalDoc, profileDoc, setProfileDoc,
    activeThread, selectThread, shareDraft, setShareDraft, me, setMe, toast, dismissToast,
    notify, addNote, markNotesRead, search, toggleSave, sendRequest, cancelRequest, decide, markRequestsSeen,
    openThread, sendMsg, addCase, removeCase, reportCase, resolveReport,
    registerDoctor, approveDoctor, toggleAccepting, addJournal, removeJournal, clearJournal, loadSampleJournal, resetDemo,
    dark, toggleDark,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
