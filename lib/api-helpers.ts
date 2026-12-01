import { NextResponse } from 'next/server';
import { connectDB } from './mongodb';
import { attachSessionCookie, getIdentity, type Identity } from './auth';

export async function withSession<T>(
  handler: (identity: Identity) => Promise<NextResponse<T> | NextResponse<{ error: string }>>
) {
  try {
    await connectDB();
    const identity = await getIdentity();
    const res = await handler(identity);
    attachSessionCookie(res, identity);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('[API Error]', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export function badRequest(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
