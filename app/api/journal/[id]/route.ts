import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { JournalEntryModel } from '@/lib/models';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid journal entry ID.');

    await JournalEntryModel.deleteOne({ id, ownerKey: identity.ownerKey });
    return NextResponse.json({ ok: true, id });
  });
}
