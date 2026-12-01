import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { NotificationModel } from '@/lib/models';

export async function POST() {
  return withSession(async (identity) => {
    await NotificationModel.updateMany(
      { ownerKey: identity.ownerKey, read: false },
      { $set: { read: true } }
    );
    return NextResponse.json({ ok: true });
  });
}
