import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { CaseModel, ReportModel, UserStateModel, type ReportDoc } from '@/lib/models';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async () => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid report ID.');

    const body = await request.json().catch(() => null);
    const verdict = body?.verdict === 'remove' || body?.verdict === 'keep' ? body.verdict : null;
    if (!verdict) return badRequest('Verdict must be remove or keep.');

    const status = verdict === 'remove' ? 'upheld' : 'dismissed';
    const updated = await ReportModel.findOneAndUpdate(
      { id },
      { $set: { status } },
      { new: true, projection: { _id: 0 } }
    ).lean<ReportDoc | null>();

    if (!updated) return badRequest('Report not found.', 404);

    if (verdict === 'remove') {
      await CaseModel.deleteOne({ id: updated.caseId });
      await UserStateModel.updateMany({ saved: updated.caseId }, { $pull: { saved: updated.caseId } });
    }

    return NextResponse.json({ report: updated });
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid report ID.');

    await ReportModel.deleteOne({ id, ownerKey: identity.ownerKey });
    return NextResponse.json({ ok: true, id });
  });
}
