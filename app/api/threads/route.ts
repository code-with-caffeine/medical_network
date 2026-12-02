import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { aliasFor } from '@/lib/data';
import { CaseModel, NotificationModel, ThreadModel, type CaseDoc, type NotificationDoc, type ThreadDoc } from '@/lib/models';
import { ensureThreadSchemaReady, formatThreadsForViewer, peerAliasForKey } from '@/lib/threads';

async function loadViewerThreads(ownerKey: string) {
  await ensureThreadSchemaReady();
  const threadDocs = await ThreadModel.find(
    { $or: [{ starterKey: ownerKey }, { recipientKey: ownerKey }] },
    { _id: 0 }
  )
    .sort({ updatedAt: -1 })
    .lean<ThreadDoc[]>();

  const caseIds = Array.from(new Set(threadDocs.map((t) => t.caseId)));
  const caseDocs = caseIds.length
    ? await CaseModel.find({ id: { $in: caseIds } }, { _id: 0, id: 1, cond: 1, alias: 1 }).lean<
        Array<Pick<CaseDoc, 'id' | 'cond' | 'alias'>>
      >()
    : [];

  const casesById = new Map(caseDocs.map((c) => [c.id, c]));
  return formatThreadsForViewer(ownerKey, threadDocs, casesById);
}

export async function GET() {
  return withSession(async (identity) => {
    const [{ threads, threadMeta, unread }, notes] = await Promise.all([
      loadViewerThreads(identity.ownerKey),
      NotificationModel.find({ ownerKey: identity.ownerKey }, { _id: 0 })
        .sort({ ts: -1 })
        .limit(30)
        .lean<NotificationDoc[]>(),
    ]);
    return NextResponse.json({ threads, threadMeta, unread, notes });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    await ensureThreadSchemaReady();
    const body = await request.json().catch(() => null);
    const caseId = Number(body?.caseId);
    if (!Number.isFinite(caseId)) return badRequest('Valid caseId is required.');

    const caseDoc = await CaseModel.findOne({ id: caseId }, { _id: 0 }).lean<CaseDoc | null>();
    if (!caseDoc) return badRequest('Journey not found.', 404);
    if (!caseDoc.open) return badRequest('This journey is not open to messages.', 403);
    if (caseDoc.ownerKey && caseDoc.ownerKey === identity.ownerKey) {
      return badRequest('You cannot start a peer chat on your own journey.', 400);
    }

    const shortKey = crypto.createHash('sha1').update(identity.ownerKey).digest('hex').slice(0, 12);
    const threadId = `t_${caseId}_${shortKey}`;

    await ThreadModel.findOneAndUpdate(
      { caseId, starterKey: identity.ownerKey },
      {
        $setOnInsert: {
          id: threadId,
          caseId,
          starterKey: identity.ownerKey,
          recipientKey: caseDoc.ownerKey ?? null,
          starterAlias: peerAliasForKey(identity.ownerKey),
          recipientAlias: caseDoc.alias || aliasFor(caseId),
          unreadBy: [],
          messages: [],
          updatedAt: Date.now(),
        },
      },
      { upsert: true, new: true }
    );

    const payload = await loadViewerThreads(identity.ownerKey);
    return NextResponse.json({ threadId, ...payload }, { status: 201 });
  });
}
