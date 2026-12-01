import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { DoctorModel, RequestModel, type RequestDoc } from '@/lib/models';

export async function GET() {
  return withSession(async (identity) => {
    const requests = await RequestModel.find({ ownerKey: identity.ownerKey }, { _id: 0 })
      .sort({ ts: -1 })
      .lean<RequestDoc[]>();
    return NextResponse.json({ requests });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const doc = typeof body?.doc === 'string' ? body.doc.trim() : '';
    const msg = typeof body?.msg === 'string' ? body.msg.trim() : '';
    const slot = typeof body?.slot === 'string' && body.slot.trim() ? body.slot.trim() : 'This week';
    const symptoms = Array.isArray(body?.symptoms)
      ? body.symptoms.filter((s: unknown): s is string => typeof s === 'string')
      : [];

    if (!doc) return badRequest('Doctor ID is required.');
    const doctor = await DoctorModel.findOne({ id: doc }).lean();
    if (!doctor) return badRequest('Doctor not found.', 404);

    const id = typeof body?.id === 'number' && Number.isFinite(body.id) ? body.id : Date.now();
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : Date.now();

    const created = await RequestModel.create({
      id,
      ownerKey: identity.ownerKey,
      doc,
      msg,
      slot,
      symptoms,
      status: 'pending',
      seen: true,
      ts,
    });

    return NextResponse.json(
      {
        request: {
          id: created.id,
          doc: created.doc,
          msg: created.msg,
          slot: created.slot,
          symptoms: created.symptoms,
          status: created.status,
          seen: created.seen,
          ts: created.ts,
        },
      },
      { status: 201 }
    );
  });
}
