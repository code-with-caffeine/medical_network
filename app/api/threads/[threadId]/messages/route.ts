import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { CaseModel, NotificationModel, ThreadModel, type CaseDoc, type ThreadDoc } from '@/lib/models';
import { ensureThreadSchemaReady } from '@/lib/threads';

export async function POST(request: Request, { params }: { params: Promise<{ threadId: string }> }) {
  return withSession(async (identity) => {
    await ensureThreadSchemaReady();
    const { threadId } = await params;
    if (!threadId) return badRequest('Invalid thread ID.');

    const thread = await ThreadModel.findOne({ id: threadId }).lean<ThreadDoc | null>();
    if (!thread) return badRequest('Conversation not found.', 404);

    const isParticipant =
      thread.starterKey === identity.ownerKey || thread.recipientKey === identity.ownerKey;
    if (!isParticipant) {
      return badRequest('Not authorized for this conversation.', 403);
    }

    const body = await request.json().catch(() => null);
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) return badRequest('Message text is required.');

    const demoReply = body?.demoReply === true && !thread.recipientKey;
    const msgId = typeof body?.id === 'string' && body.id ? body.id : crypto.randomUUID();
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : Date.now();
    const senderKey = demoReply ? 'demo-peer' : identity.ownerKey;

    const otherKey = demoReply
      ? identity.ownerKey
      : identity.ownerKey === thread.starterKey
        ? thread.recipientKey
        : thread.starterKey;

    const updateQuery: Record<string, unknown> = {
      $set: { updatedAt: ts },
      $push: { messages: { id: msgId, senderKey, text, ts } },
      $pull: { unreadBy: identity.ownerKey },
    };

    if (otherKey && (!demoReply || body?.unread === true)) {
      delete updateQuery.$pull;
      await ThreadModel.updateOne(
        { id: threadId },
        {
          $set: { updatedAt: ts },
          $push: { messages: { id: msgId, senderKey, text, ts } },
          $addToSet: { unreadBy: otherKey },
        }
      );
      if (!demoReply) {
        await ThreadModel.updateOne({ id: threadId }, { $pull: { unreadBy: identity.ownerKey } });
      }
    } else {
      await ThreadModel.updateOne({ id: threadId }, updateQuery);
    }

    if (otherKey && !demoReply) {
      const caseDoc = await CaseModel.findOne({ id: thread.caseId }, { _id: 0, cond: 1 }).lean<
        Pick<CaseDoc, 'cond'> | null
      >();
      const senderAlias =
        identity.ownerKey === thread.starterKey ? thread.starterAlias : thread.recipientAlias;
      await NotificationModel.create({
        id: Date.now() + Math.random(),
        ownerKey: otherKey,
        text: `${senderAlias} sent you a message${caseDoc?.cond ? ` (${caseDoc.cond})` : ''}`,
        ts,
        read: false,
      });
    }

    const updated = await ThreadModel.findOne({ id: threadId }, { _id: 0 }).lean<ThreadDoc | null>();
    if (!updated) return badRequest('Conversation not found.', 404);

    return NextResponse.json(
      {
        message: {
          id: msgId,
          from: senderKey === identity.ownerKey ? 'me' : 'peer',
          text,
          ts,
        },
        unread: updated.unreadBy.includes(identity.ownerKey),
      },
      { status: 201 }
    );
  });
}
