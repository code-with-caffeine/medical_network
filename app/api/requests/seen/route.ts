import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { RequestModel } from '@/lib/models';

export async function POST() {
  return withSession(async (identity) => {
    await RequestModel.updateMany(
      { ownerKey: identity.ownerKey, seen: false },
      { $set: { seen: true } }
    );
    return NextResponse.json({ ok: true });
  });
}
