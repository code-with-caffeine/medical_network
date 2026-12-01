import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { CaseModel, UserStateModel } from '@/lib/models';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async () => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid case ID.');

    await CaseModel.deleteOne({ id });
    await UserStateModel.updateMany({ saved: id }, { $pull: { saved: id } });
    return NextResponse.json({ ok: true, id });
  });
}
