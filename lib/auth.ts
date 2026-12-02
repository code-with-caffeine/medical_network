import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import {
  CaseModel,
  DoctorModel,
  JournalEntryModel,
  NotificationModel,
  ReportModel,
  RequestModel,
  ThreadModel,
  UserModel,
  UserStateModel,
  type UserDoc,
} from './models';

import dns from "node:dns/promises";

dns.setServers(["1.1.1.1", "1.0.0.1"]);

export const SESSION_COOKIE = 'mm_sid';
export const AUTH_COOKIE = 'mm_auth';
const THIRTY_DAYS = 60 * 60 * 24 * 30;

function getSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const seed = process.env.MONGODB_URI || 'medmatch-local-dev-secret';
  return crypto.createHash('sha256').update(seed).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload: { uid: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): { uid: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { uid: string; exp: number };
    if (!parsed?.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface Identity {
  sessionId: string;
  isNewSession: boolean;
  userId: string | null;
  ownerKey: string;
  anonOwnerKey: string;
  user: Pick<UserDoc, 'id' | 'email' | 'name' | 'role' | 'doctorId'> | null;
}

/** Resolve the current caller from cookies; always falls back to an anonymous session so login stays optional. */
export async function getIdentity(): Promise<Identity> {
  const cookieStore = await cookies();
  const existingSid = cookieStore.get(SESSION_COOKIE)?.value;
  const isNewSession = !existingSid || existingSid.length < 8;
  const sessionId = isNewSession ? crypto.randomUUID() : existingSid;
  const anonOwnerKey = `anon:${sessionId}`;

  const authToken = cookieStore.get(AUTH_COOKIE)?.value;
  if (authToken) {
    const parsed = verifyToken(authToken);
    if (parsed) {
      const user = await UserModel.findOne({ id: parsed.uid }).lean<UserDoc | null>();
      if (user) {
        return {
          sessionId,
          isNewSession,
          userId: user.id,
          ownerKey: `user:${user.id}`,
          anonOwnerKey,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            doctorId: user.doctorId,
          },
        };
      }
    }
  }

  return {
    sessionId,
    isNewSession,
    userId: null,
    ownerKey: anonOwnerKey,
    anonOwnerKey,
    user: null,
  };
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export function attachSessionCookie(res: NextResponse, identity: Pick<Identity, 'sessionId' | 'isNewSession'>) {
  if (identity.isNewSession) {
    res.cookies.set(SESSION_COOKIE, identity.sessionId, cookieOptions(THIRTY_DAYS));
  }
}

export function setAuthCookie(res: NextResponse, userId: string) {
  const token = signToken({ uid: userId, exp: Date.now() + THIRTY_DAYS * 1000 });
  res.cookies.set(AUTH_COOKIE, token, cookieOptions(THIRTY_DAYS));
}

export function clearAuthCookie(res: NextResponse) {
  res.cookies.delete(AUTH_COOKIE);
}

/** Move anonymous session records into a signed-in user's account so pre-login activity is preserved. */
export async function mergeAnonToUser(anonOwnerKey: string, userOwnerKey: string): Promise<void> {
  if (!anonOwnerKey || anonOwnerKey === userOwnerKey) return;

  await Promise.all([
    CaseModel.updateMany({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } }),
    DoctorModel.updateMany({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } }),
    RequestModel.updateMany({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } }),
    ReportModel.updateMany({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } }),
    NotificationModel.updateMany({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } }),
  ]);

  const anonJournal = await JournalEntryModel.find({ ownerKey: anonOwnerKey }).lean();
  for (const entry of anonJournal) {
    const existing = await JournalEntryModel.findOne({ ownerKey: userOwnerKey, date: entry.date }).lean();
    if (!existing) {
      await JournalEntryModel.updateOne({ id: entry.id }, { $set: { ownerKey: userOwnerKey } });
    } else {
      await JournalEntryModel.deleteOne({ id: entry.id });
    }
  }

  // Update threads where this anonymous session was recipient, sender, or unread target
  await ThreadModel.updateMany({ recipientKey: anonOwnerKey }, { $set: { recipientKey: userOwnerKey } });
  await ThreadModel.updateMany(
    { 'messages.senderKey': anonOwnerKey },
    { $set: { 'messages.$[elem].senderKey': userOwnerKey } },
    { arrayFilters: [{ 'elem.senderKey': anonOwnerKey }] }
  );
  await ThreadModel.updateMany({ unreadBy: anonOwnerKey }, { $addToSet: { unreadBy: userOwnerKey } });
  await ThreadModel.updateMany({ unreadBy: anonOwnerKey }, { $pull: { unreadBy: anonOwnerKey } });

  const anonStartedThreads = await ThreadModel.find({ starterKey: anonOwnerKey }).lean();
  for (const thread of anonStartedThreads) {
    const existing = await ThreadModel.findOne({ caseId: thread.caseId, starterKey: userOwnerKey }).lean();
    if (!existing) {
      await ThreadModel.updateOne({ id: thread.id }, { $set: { starterKey: userOwnerKey } });
    } else {
      const seenIds = new Set(existing.messages.map((m) => m.id));
      const mergedMsgs = [
        ...existing.messages,
        ...thread.messages.filter((m) => !seenIds.has(m.id)),
      ].sort((a, b) => a.ts - b.ts);
      const mergedUnread = Array.from(new Set([...(existing.unreadBy || []), ...(thread.unreadBy || [])]));
      await ThreadModel.updateOne(
        { id: existing.id },
        {
          $set: {
            messages: mergedMsgs,
            unreadBy: mergedUnread,
            updatedAt: Math.max(existing.updatedAt, thread.updatedAt),
          },
        }
      );
      await ThreadModel.deleteOne({ id: thread.id });
    }
  }

  const anonState = await UserStateModel.findOne({ ownerKey: anonOwnerKey }).lean();
  if (anonState) {
    const userState = await UserStateModel.findOne({ ownerKey: userOwnerKey }).lean();
    if (!userState) {
      await UserStateModel.updateOne({ ownerKey: anonOwnerKey }, { $set: { ownerKey: userOwnerKey } });
    } else {
      const saved = Array.from(new Set([...(userState.saved || []), ...(anonState.saved || [])]));
      await UserStateModel.updateOne(
        { ownerKey: userOwnerKey },
        {
          $set: {
            saved,
            picked: userState.picked?.length ? userState.picked : anonState.picked || [],
            searched: userState.searched ?? anonState.searched ?? null,
          },
        }
      );
      await UserStateModel.deleteOne({ ownerKey: anonOwnerKey });
    }
  }
}
