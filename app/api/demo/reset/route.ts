import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { buildBootstrapPayload, resetDemoData } from '@/lib/seed';

export async function POST() {
  return withSession(async (identity) => {
    await resetDemoData(identity.ownerKey);
    const payload = await buildBootstrapPayload(identity);
    return NextResponse.json(payload);
  });
}
