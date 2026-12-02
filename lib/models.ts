import mongoose, { Schema, type Model } from 'mongoose';

export interface UserDoc {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'patient' | 'doctor' | 'admin';
  doctorId: string | null;
  createdAt: number;
}

export interface DoctorDoc {
  id: string;
  name: string;
  spec: string;
  city: string;
  status: 'pending' | 'verified' | 'rejected';
  accepting: boolean;
  licence: string;
  leads: number;
  ownerKey: string | null;
  createdAt: number;
}

export interface CaseDoc {
  id: number;
  src: 'doctor' | 'patient';
  doc: string | null;
  ownerKey: string | null;
  cond: string;
  sym: string[];
  tx: string;
  out: 'improved' | 'partial' | 'none';
  open: boolean;
  alias: string;
  ts: number;
}

export interface RequestDoc {
  id: number;
  ownerKey: string;
  doc: string;
  msg: string;
  slot: string;
  symptoms: string[];
  status: 'pending' | 'accepted' | 'declined';
  seen: boolean;
  ts: number;
}

export interface ThreadMessage {
  id: string;
  senderKey: string;
  text: string;
  ts: number;
}

export interface ThreadDoc {
  id: string;
  caseId: number;
  starterKey: string;
  recipientKey: string | null;
  starterAlias: string;
  recipientAlias: string;
  unreadBy: string[];
  messages: ThreadMessage[];
  updatedAt: number;
}

export interface JournalEntryDoc {
  id: number;
  ownerKey: string;
  date: string;
  sev: number;
  sym: string[];
  tx: string;
  note: string;
}

export interface ReportDoc {
  id: number;
  ownerKey: string;
  caseId: number;
  reason: string;
  status: 'open' | 'upheld' | 'dismissed';
  ts: number;
}

export interface NotificationDoc {
  id: number;
  ownerKey: string;
  text: string;
  ts: number;
  read: boolean;
}

export interface UserStateDoc {
  ownerKey: string;
  saved: number[];
  picked: string[];
  searched: string[] | null;
}

const UserSchema = new Schema<UserDoc>(
  {
    id: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['patient', 'doctor', 'admin'], default: 'patient' },
    doctorId: { type: String, default: null },
    createdAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const DoctorSchema = new Schema<DoctorDoc>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    spec: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    accepting: { type: Boolean, default: true },
    licence: { type: String, required: true, trim: true },
    leads: { type: Number, default: 0 },
    ownerKey: { type: String, default: null },
    createdAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const CaseSchema = new Schema<CaseDoc>(
  {
    id: { type: Number, required: true, unique: true },
    src: { type: String, enum: ['doctor', 'patient'], required: true },
    doc: { type: String, default: null },
    ownerKey: { type: String, default: null, index: true },
    cond: { type: String, required: true, trim: true },
    sym: { type: [String], default: [] },
    tx: { type: String, required: true, trim: true },
    out: { type: String, enum: ['improved', 'partial', 'none'], required: true },
    open: { type: Boolean, default: true },
    alias: { type: String, default: '' },
    ts: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const RequestSchema = new Schema<RequestDoc>(
  {
    id: { type: Number, required: true, unique: true },
    ownerKey: { type: String, required: true, index: true },
    doc: { type: String, required: true, index: true },
    msg: { type: String, default: '' },
    slot: { type: String, default: 'This week' },
    symptoms: { type: [String], default: [] },
    status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
    seen: { type: Boolean, default: true },
    ts: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const ThreadMessageSchema = new Schema<ThreadMessage>(
  {
    id: { type: String, required: true },
    senderKey: { type: String, required: true },
    text: { type: String, required: true },
    ts: { type: Number, required: true },
  },
  { _id: false }
);

const ThreadSchema = new Schema<ThreadDoc>(
  {
    id: { type: String, required: true, unique: true },
    caseId: { type: Number, required: true, index: true },
    starterKey: { type: String, required: true, index: true },
    recipientKey: { type: String, default: null, index: true },
    starterAlias: { type: String, required: true },
    recipientAlias: { type: String, required: true },
    unreadBy: { type: [String], default: [] },
    messages: { type: [ThreadMessageSchema], default: [] },
    updatedAt: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);
ThreadSchema.index({ caseId: 1, starterKey: 1 }, { unique: true });

const JournalEntrySchema = new Schema<JournalEntryDoc>(
  {
    id: { type: Number, required: true, unique: true },
    ownerKey: { type: String, required: true, index: true },
    date: { type: String, required: true },
    sev: { type: Number, required: true, min: 0, max: 10 },
    sym: { type: [String], default: [] },
    tx: { type: String, default: '' },
    note: { type: String, default: '' },
  },
  { versionKey: false }
);
JournalEntrySchema.index({ ownerKey: 1, date: 1 }, { unique: true });

const ReportSchema = new Schema<ReportDoc>(
  {
    id: { type: Number, required: true, unique: true },
    ownerKey: { type: String, required: true, index: true },
    caseId: { type: Number, required: true, index: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['open', 'upheld', 'dismissed'], default: 'open' },
    ts: { type: Number, default: () => Date.now() },
  },
  { versionKey: false }
);

const NotificationSchema = new Schema<NotificationDoc>(
  {
    id: { type: Number, required: true, unique: true },
    ownerKey: { type: String, required: true, index: true },
    text: { type: String, required: true },
    ts: { type: Number, default: () => Date.now() },
    read: { type: Boolean, default: false },
  },
  { versionKey: false }
);

const UserStateSchema = new Schema<UserStateDoc>(
  {
    ownerKey: { type: String, required: true, unique: true },
    saved: { type: [Number], default: [] },
    picked: { type: [String], default: [] },
    searched: { type: [String], default: null },
  },
  { versionKey: false }
);

function getModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) || mongoose.model<T>(name, schema);
}

export const UserModel = getModel<UserDoc>('User', UserSchema);
export const DoctorModel = getModel<DoctorDoc>('Doctor', DoctorSchema);
export const CaseModel = getModel<CaseDoc>('Case', CaseSchema);
export const RequestModel = getModel<RequestDoc>('Request', RequestSchema);
export const ThreadModel = getModel<ThreadDoc>('Thread', ThreadSchema);
export const JournalEntryModel = getModel<JournalEntryDoc>('JournalEntry', JournalEntrySchema);
export const ReportModel = getModel<ReportDoc>('Report', ReportSchema);
export const NotificationModel = getModel<NotificationDoc>('Notification', NotificationSchema);
export const UserStateModel = getModel<UserStateDoc>('UserState', UserStateSchema);
