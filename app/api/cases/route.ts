import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { aliasFor } from '@/lib/data';
import { CaseModel, DoctorModel, UserStateModel, type CaseDoc } from '@/lib/models';

export async function GET() {
  return withSession(async (identity) => {
    const docs = await CaseModel.find({}, { _id: 0 }).sort({ ts: 1 }).lean<CaseDoc[]>();
    const cases = docs.map((c) => {
      const isMine = c.ownerKey === identity.ownerKey && c.src === 'patient';
      return {
        id: c.id,
        src: c.src,
        doc: c.doc,
        cond: c.cond,
        sym: c.sym,
        tx: c.tx,
        out: c.out,
        open: c.open,
        alias: isMine ? 'You' : c.alias,
        ts: c.ts,
        ...(isMine ? { mine: true } : {}),
      };
    });
    return NextResponse.json({ cases });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const src = body?.src === 'doctor' ? 'doctor' : 'patient';
    const cond = typeof body?.cond === 'string' ? body.cond.trim() : '';
    const tx = typeof body?.tx === 'string' ? body.tx.trim() : '';
    const out = body?.out === 'improved' || body?.out === 'partial' || body?.out === 'none' ? body.out : null;
    const sym = Array.isArray(body?.sym)
      ? body.sym.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];

    if (!cond || !tx || !out || !sym.length) {
      return badRequest('Diagnosis, symptoms, treatment, and outcome are required.');
    }

    const docId = src === 'doctor' && typeof body?.doc === 'string' ? body.doc : null;
    if (src === 'doctor') {
      if (!docId) return badRequest('Doctor ID is required for doctor cases.');
      const doc = await DoctorModel.findOne({ id: docId }).lean();
      if (!doc || doc.status !== 'verified') {
        return badRequest('Only verified doctors can publish cases.', 403);
      }
    }

    const id = typeof body?.id === 'number' && Number.isFinite(body.id) ? body.id : Date.now();
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : Date.now();
    const open = src === 'doctor' ? false : body?.open !== false;
    const rawAlias = typeof body?.alias === 'string' && body.alias && body.alias !== 'You' ? body.alias : aliasFor(id);

    const created = await CaseModel.findOneAndUpdate(
      { id },
      {
        $setOnInsert: {
          id,
          src,
          doc: docId,
          ownerKey: identity.ownerKey,
          cond,
          sym,
          tx,
          out,
          open,
          alias: src === 'doctor' ? '' : rawAlias,
          ts,
        },
      },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean<CaseDoc | null>();

    if (!created) {
      return badRequest('Failed to save case.', 500);
    }

    if (body?.restoreSaved) {
      await UserStateModel.updateOne(
        { ownerKey: identity.ownerKey },
        { $addToSet: { saved: id } },
        { upsert: true }
      );
    }

    const isMine = created.ownerKey === identity.ownerKey && created.src === 'patient';
    return NextResponse.json(
      {
        case: {
          id: created.id,
          src: created.src,
          doc: created.doc,
          cond: created.cond,
          sym: created.sym,
          tx: created.tx,
          out: created.out,
          open: created.open,
          alias: isMine ? 'You' : created.alias,
          ts: created.ts,
          ...(isMine ? { mine: true } : {}),
        },
      },
      { status: 201 }
    );
  });
}
