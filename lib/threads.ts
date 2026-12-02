import crypto from 'node:crypto';
import { ThreadModel, type CaseDoc, type ThreadDoc } from './models';

let migrated = false;

/** Drop legacy single-owner thread index/docs once if upgrading from earlier prototype schema. */
export async function ensureThreadSchemaReady(): Promise<void> {
  if (migrated) return;
  try {
    await ThreadModel.collection.dropIndex('ownerKey_1_caseId_1').catch(() => {});
    await ThreadModel.deleteMany({ starterKey: { $exists: false } });
    await ThreadModel.syncIndexes().catch(() => {});
  } finally {
    migrated = true;
  }
}

/** Deterministic anonymous alias for a peer starting a conversation. */
export function peerAliasForKey(key: string): string {
  const hash = crypto.createHash('sha256').update(key).digest();
  const num = 1000 + (hash.readUInt16BE(0) % 9000);
  return `Peer #${num}`;
}

export interface ClientThreadMessage {
  id: string;
  from: 'me' | 'peer';
  text: string;
  ts: number;
}

export interface ClientThreadMeta {
  id: string;
  caseId: number;
  peerAlias: string;
  cond: string;
  isRealPeer: boolean;
  isAuthor: boolean;
  updatedAt: number;
}

export function formatThreadsForViewer(
  ownerKey: string,
  threadDocs: ThreadDoc[],
  casesById: Map<number, Pick<CaseDoc, 'id' | 'cond' | 'alias'>>
) {
  const threads: Record<string, ClientThreadMessage[]> = {};
  const threadMeta: Record<string, ClientThreadMeta> = {};
  const unread: Record<string, boolean> = {};

  for (const t of threadDocs) {
    const c = casesById.get(t.caseId);
    const isStarter = t.starterKey === ownerKey;
    threads[t.id] = (t.messages || []).map((m) => ({
      id: m.id,
      from: m.senderKey === ownerKey ? 'me' : 'peer',
      text: m.text,
      ts: m.ts,
    }));
    threadMeta[t.id] = {
      id: t.id,
      caseId: t.caseId,
      peerAlias: isStarter ? t.recipientAlias || c?.alias || 'Peer' : t.starterAlias,
      cond: c?.cond || 'Journey',
      isRealPeer: Boolean(t.recipientKey),
      isAuthor: t.recipientKey === ownerKey,
      updatedAt: t.updatedAt,
    };
    if ((t.unreadBy || []).includes(ownerKey)) {
      unread[t.id] = true;
    }
  }

  return { threads, threadMeta, unread };
}
