import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { ThreadModel, type ThreadDoc } from '@/lib/models';

export async function POST(_request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  return withSession(async (identity) => {
    const { caseId: rawId } = await params;
    const caseId = Number(rawId);
    if (!Number.isFinite(caseId)) return badRequest('Invalid case ID.');

    const thread = await ThreadModel.findOneAndUpdate(
      { ownerKey: identity.ownerKey, caseId },
      {
        $setOnInsert: {
          ownerKey: identity.ownerKey,
          caseId,
          unread: false,
          messages: [],
          updatedAt: Date.now(),
        },
      },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean<ThreadDoc>();

    return NextResponse.json({ thread });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  return withSession(async (identity) => {
    const { caseId: rawId } = await params;
    const caseId = Number(rawId);
    if (!Number.isFinite(caseId)) return badRequest('Invalid case ID.');

    const body = await request.json().catch(() => null);
    const unread = typeof body?.unread === 'boolean' ? body.unread : false;

    await ThreadModel.updateOne(
      { ownerKey: identity.ownerKey, caseId },
      { $set: { unread } }
    );

    return NextResponse.json({ ok: true, caseId, unread });
  });
}
