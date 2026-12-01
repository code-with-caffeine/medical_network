import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { DoctorModel, NotificationModel, RequestModel, type DoctorDoc, type RequestDoc } from '@/lib/models';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid request ID.');

    const body = await request.json().catch(() => null);
    const status = body?.status === 'accepted' || body?.status === 'declined' ? body.status : null;
    if (!status) return badRequest('Status must be accepted or declined.');

    const updated = await RequestModel.findOneAndUpdate(
      { id, ownerKey: identity.ownerKey },
      { $set: { status, seen: false } },
      { new: true, projection: { _id: 0 } }
    ).lean<RequestDoc | null>();

    if (!updated) return badRequest('Consultation request not found.', 404);

    const doctor = await DoctorModel.findOne({ id: updated.doc }).lean<DoctorDoc | null>();
    const docName = doctor?.name || 'Doctor';
    const note = await NotificationModel.create({
      id: Date.now() + Math.random(),
      ownerKey: identity.ownerKey,
      text: `${docName} ${status} your consultation request`,
      ts: Date.now(),
      read: false,
    });

    return NextResponse.json({
      request: updated,
      note: { id: note.id, text: note.text, ts: note.ts, read: note.read },
    });
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isFinite(id)) return badRequest('Invalid request ID.');

    await RequestModel.deleteOne({ id, ownerKey: identity.ownerKey });
    return NextResponse.json({ ok: true, id });
  });
}
