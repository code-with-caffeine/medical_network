import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { ThreadModel, type ThreadDoc } from '@/lib/models';
import { ensureThreadSchemaReady } from '@/lib/threads';

export async function PATCH(request: Request, { params }: { params: Promise<{ threadId: string }> }) {
  return withSession(async (identity) => {
    await ensureThreadSchemaReady();
    const { threadId } = await params;
    if (!threadId) return badRequest('Invalid thread ID.');

    const thread = await ThreadModel.findOne({ id: threadId }).lean<ThreadDoc | null>();
    if (!thread) return badRequest('Conversation not found.', 404);
    if (thread.starterKey !== identity.ownerKey && thread.recipientKey !== identity.ownerKey) {
      return badRequest('Not authorized for this conversation.', 403);
    }

    const body = await request.json().catch(() => null);
    const unread = body?.unread === true;

    if (unread) {
      await ThreadModel.updateOne({ id: threadId }, { $addToSet: { unreadBy: identity.ownerKey } });
    } else {
      await ThreadModel.updateOne({ id: threadId }, { $pull: { unreadBy: identity.ownerKey } });
    }

    return NextResponse.json({ ok: true, threadId, unread });
  });
}
