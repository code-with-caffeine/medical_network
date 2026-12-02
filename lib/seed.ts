import { SEED, SEED_DOCTORS } from './data';
import {
  CaseModel,
  DoctorModel,
  JournalEntryModel,
  NotificationModel,
  ReportModel,
  RequestModel,
  ThreadModel,
  UserStateModel,
  type CaseDoc,
  type DoctorDoc,
  type JournalEntryDoc,
  type NotificationDoc,
  type ReportDoc,
  type RequestDoc,
  type ThreadDoc,
  type UserStateDoc,
} from './models';
import type { Identity } from './auth';
import { ensureThreadSchemaReady, formatThreadsForViewer } from './threads';

/** Seed doctors and baseline cases once when the database is empty. */
export async function ensureSeeded(): Promise<void> {
  await ensureThreadSchemaReady();
  const [doctorCount, caseCount] = await Promise.all([
    DoctorModel.estimatedDocumentCount(),
    CaseModel.estimatedDocumentCount(),
  ]);

  if (doctorCount === 0) {
    const doctors = Object.values(SEED_DOCTORS).map((d) => ({
      ...d,
      leads: 0,
      ownerKey: null,
      createdAt: Date.now(),
    }));
    await DoctorModel.insertMany(doctors, { ordered: false }).catch(() => {});
  }

  if (caseCount === 0) {
    const cases = SEED.map((c) => ({
      ...c,
      ownerKey: null,
    }));
    await CaseModel.insertMany(cases, { ordered: false }).catch(() => {});
  }
}

/** Reset the database seed data and clear the current session/user's demo state. */
export async function resetDemoData(ownerKey: string): Promise<void> {
  await Promise.all([
    DoctorModel.deleteMany({}),
    CaseModel.deleteMany({}),
    RequestModel.deleteMany({ ownerKey }),
    ThreadModel.deleteMany({ $or: [{ starterKey: ownerKey }, { recipientKey: ownerKey }] }),
    JournalEntryModel.deleteMany({ ownerKey }),
    ReportModel.deleteMany({}),
    NotificationModel.deleteMany({ ownerKey }),
    UserStateModel.deleteMany({ ownerKey }),
  ]);
  await ensureSeeded();
}

/** Build the initial hydrated payload expected by AppProvider. */
export async function buildBootstrapPayload(identity: Identity) {
  await ensureSeeded();
  const { ownerKey, user } = identity;

  const [doctorDocs, caseDocs, requestDocs, threadDocs, journalDocs, reportDocs, noteDocs, userState] =
    await Promise.all([
      DoctorModel.find({}, { _id: 0 }).sort({ createdAt: 1 }).lean<DoctorDoc[]>(),
      CaseModel.find({}, { _id: 0 }).sort({ ts: 1 }).lean<CaseDoc[]>(),
      RequestModel.find({ ownerKey }, { _id: 0 }).sort({ ts: -1 }).lean<RequestDoc[]>(),
      ThreadModel.find({ $or: [{ starterKey: ownerKey }, { recipientKey: ownerKey }] }, { _id: 0 })
        .sort({ updatedAt: -1 })
        .lean<ThreadDoc[]>(),
      JournalEntryModel.find({ ownerKey }, { _id: 0 }).sort({ date: 1 }).lean<JournalEntryDoc[]>(),
      ReportModel.find({}, { _id: 0 }).sort({ ts: -1 }).lean<ReportDoc[]>(),
      NotificationModel.find({ ownerKey }, { _id: 0 }).sort({ ts: -1 }).limit(30).lean<NotificationDoc[]>(),
      UserStateModel.findOne({ ownerKey }, { _id: 0 }).lean<UserStateDoc | null>(),
    ]);

  const doctors: Record<string, Omit<DoctorDoc, 'leads' | 'ownerKey' | 'createdAt'>> = {};
  const leads: Record<string, number> = {};
  for (const d of doctorDocs) {
    doctors[d.id] = {
      id: d.id,
      name: d.name,
      spec: d.spec,
      city: d.city,
      status: d.status,
      accepting: d.accepting,
      licence: d.licence,
    };
    if (d.leads > 0) {
      leads[d.id] = d.leads;
    }
  }

  const cases = caseDocs.map((c) => {
    const isMine = c.ownerKey === ownerKey && c.src === 'patient';
    return {
      id: c.id,
      src: c.src,
      doc: c.doc,
      cond: c.cond,
      sym: c.sym,
      tx: c.tx,
      out: c.out,
      open: c.open,
      alias: isMine ? 'You' : c.alias,
      ts: c.ts,
      ...(isMine ? { mine: true } : {}),
    };
  });

  const casesById = new Map(caseDocs.map((c) => [c.id, c]));
  const { threads, threadMeta, unread } = formatThreadsForViewer(ownerKey, threadDocs, casesById);

  return {
    user,
    cases,
    doctors,
    requests: requestDocs,
    threads,
    threadMeta,
    unread,
    saved: userState?.saved || [],
    leads,
    journal: journalDocs,
    reports: reportDocs,
    notes: noteDocs,
    picked: userState?.picked || [],
    searched: userState?.searched || null,
  };
}
