import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { JournalEntryModel, type JournalEntryDoc } from '@/lib/models';

export async function GET() {
  return withSession(async (identity) => {
    const entries = await JournalEntryModel.find({ ownerKey: identity.ownerKey }, { _id: 0 })
      .sort({ date: 1 })
      .lean<JournalEntryDoc[]>();
    return NextResponse.json({ journal: entries });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const date = typeof body?.date === 'string' ? body.date.trim() : '';
    const sev = Number(body?.sev);
    const sym = Array.isArray(body?.sym)
      ? body.sym.filter((s: unknown): s is string => typeof s === 'string')
      : [];
    const tx = typeof body?.tx === 'string' ? body.tx.trim() : '';
    const note = typeof body?.note === 'string' ? body.note.trim() : '';
    const id = typeof body?.id === 'number' && Number.isFinite(body.id) ? body.id : Date.now();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return badRequest('Valid date (YYYY-MM-DD) is required.');
    if (!Number.isFinite(sev) || sev < 0 || sev > 10) return badRequest('Severity must be between 0 and 10.');

    const entry = await JournalEntryModel.findOneAndUpdate(
      { ownerKey: identity.ownerKey, date },
      {
        $set: { id, ownerKey: identity.ownerKey, date, sev, sym, tx, note },
      },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean<JournalEntryDoc>();

    return NextResponse.json({ entry }, { status: 201 });
  });
}

export async function DELETE() {
  return withSession(async (identity) => {
    await JournalEntryModel.deleteMany({ ownerKey: identity.ownerKey });
    return NextResponse.json({ ok: true });
  });
}
