import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { NotificationModel } from '@/lib/models';

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const id = typeof body?.id === 'number' && Number.isFinite(body.id) ? body.id : Date.now() + Math.random();
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : Date.now();

    if (!text) return badRequest('Notification text is required.');

    const note = await NotificationModel.create({
      id,
      ownerKey: identity.ownerKey,
      text,
      ts,
      read: false,
    });

    return NextResponse.json(
      { note: { id: note.id, text: note.text, ts: note.ts, read: note.read } },
      { status: 201 }
    );
  });
}
