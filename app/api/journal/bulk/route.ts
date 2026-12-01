import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { JournalEntryModel, type JournalEntryDoc } from '@/lib/models';

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const entries = Array.isArray(body?.entries) ? body.entries : null;
    if (!entries) return badRequest('Entries array is required.');

    const docs: JournalEntryDoc[] = [];
    for (const item of entries) {
      if (!item || typeof item.date !== 'string') continue;
      const sev = Number(item.sev);
      if (!Number.isFinite(sev) || sev < 0 || sev > 10) continue;
      docs.push({
        id: typeof item.id === 'number' && Number.isFinite(item.id) ? item.id : Date.now() + docs.length,
        ownerKey: identity.ownerKey,
        date: item.date,
        sev,
        sym: Array.isArray(item.sym) ? item.sym.filter((s: unknown): s is string => typeof s === 'string') : [],
        tx: typeof item.tx === 'string' ? item.tx : '',
        note: typeof item.note === 'string' ? item.note : '',
      });
    }

    await JournalEntryModel.deleteMany({ ownerKey: identity.ownerKey });
    if (docs.length) {
      await JournalEntryModel.insertMany(docs);
    }

    return NextResponse.json({
      journal: docs.map((d) => ({
        id: d.id,
        date: d.date,
        sev: d.sev,
        sym: d.sym,
        tx: d.tx,
        note: d.note,
      })),
    });
  });
}
