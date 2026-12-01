import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { UserStateModel } from '@/lib/models';

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid case ID.');

    const existing = await UserStateModel.findOne({ ownerKey: identity.ownerKey }).lean();
    const current = existing?.saved || [];
    const saved = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];

    await UserStateModel.updateOne(
      { ownerKey: identity.ownerKey },
      { $set: { saved } },
      { upsert: true }
    );

    return NextResponse.json({ saved });
  });
}
