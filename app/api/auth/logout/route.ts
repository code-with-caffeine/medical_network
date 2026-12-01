import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { clearAuthCookie } from '@/lib/auth';
import { buildBootstrapPayload } from '@/lib/seed';

export async function POST() {
  return withSession(async (identity) => {
    const anonIdentity = {
      ...identity,
      userId: null,
      ownerKey: identity.anonOwnerKey,
      user: null,
    };
    const bootstrap = await buildBootstrapPayload(anonIdentity);
    const res = NextResponse.json({ ok: true, user: null, bootstrap });
    clearAuthCookie(res);
    return res;
  });
}
