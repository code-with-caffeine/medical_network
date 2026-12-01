import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { buildBootstrapPayload } from '@/lib/seed';

export async function GET() {
  return withSession(async (identity) => {
    const payload = await buildBootstrapPayload(identity);
    return NextResponse.json(payload);
  });
}
