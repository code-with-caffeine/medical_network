import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';

export async function GET() {
  return withSession(async (identity) => {
    return NextResponse.json({ user: identity.user });
  });
}
