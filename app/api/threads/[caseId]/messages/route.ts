import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { ThreadModel, type ThreadDoc } from '@/lib/models';

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  return withSession(async (identity) => {
    const { caseId: rawId } = await params;
    const caseId = Number(rawId);
    if (!Number.isFinite(caseId)) return badRequest('Invalid case ID.');

    const body = await request.json().catch(() => null);
    const from = body?.from === 'peer' ? 'peer' : 'me';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : Date.now();
    const unread = typeof body?.unread === 'boolean' ? body.unread : undefined;

    if (!text) return badRequest('Message text is required.');

    const setFields: Record<string, unknown> = { updatedAt: ts };
    if (typeof unread === 'boolean') setFields.unread = unread;

    const thread = await ThreadModel.findOneAndUpdate(
      { ownerKey: identity.ownerKey, caseId },
      {
        $set: setFields,
        $push: { messages: { from, text, ts } },
      },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean<ThreadDoc>();

    return NextResponse.json({ thread }, { status: 201 });
  });
}
