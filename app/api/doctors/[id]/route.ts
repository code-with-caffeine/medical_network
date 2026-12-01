import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { DoctorModel, NotificationModel, type DoctorDoc } from '@/lib/models';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withSession(async (identity) => {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const doc = await DoctorModel.findOne({ id }).lean<DoctorDoc | null>();
    if (!doc) return badRequest('Doctor not found.', 404);

    const updates: Partial<DoctorDoc> = {};
    let noteText: string | null = null;

    if (body?.status === 'verified' || body?.status === 'rejected') {
      updates.status = body.status;
      noteText = `${doc.name}: licence ${body.status === 'verified' ? 'verified' : 'rejected'}`;
    }

    if (typeof body?.accepting === 'boolean') {
      updates.accepting = body.accepting;
    } else if (body?.toggleAccepting) {
      updates.accepting = !doc.accepting;
    }

    if (!Object.keys(updates).length) {
      return badRequest('No valid updates provided.');
    }

    const updated = await DoctorModel.findOneAndUpdate(
      { id },
      { $set: updates },
      { new: true, projection: { _id: 0 } }
    ).lean<DoctorDoc>();

    let note = null;
    if (noteText) {
      note = await NotificationModel.create({
        id: Date.now() + Math.random(),
        ownerKey: identity.ownerKey,
        text: noteText,
        ts: Date.now(),
        read: false,
      });
    }

    return NextResponse.json({
      doctor: updated
        ? {
            id: updated.id,
            name: updated.name,
            spec: updated.spec,
            city: updated.city,
            status: updated.status,
            accepting: updated.accepting,
            licence: updated.licence,
          }
        : null,
      note: note ? { id: note.id, text: note.text, ts: note.ts, read: note.read } : null,
    });
  });
}
