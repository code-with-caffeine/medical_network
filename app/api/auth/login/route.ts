import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { mergeAnonToUser, setAuthCookie, verifyPassword } from '@/lib/auth';
import { UserModel, type UserDoc } from '@/lib/models';
import { buildBootstrapPayload } from '@/lib/seed';

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) return badRequest('Email and password are required.');

    const userDoc = await UserModel.findOne({ email }).lean<UserDoc | null>();
    if (!userDoc || !verifyPassword(password, userDoc.passwordHash)) {
      return badRequest('Invalid email or password.', 401);
    }

    const userOwnerKey = `user:${userDoc.id}`;
    await mergeAnonToUser(identity.anonOwnerKey, userOwnerKey);

    const signedInIdentity = {
      ...identity,
      userId: userDoc.id,
      ownerKey: userOwnerKey,
      user: {
        id: userDoc.id,
        email: userDoc.email,
        name: userDoc.name,
        role: userDoc.role,
        doctorId: userDoc.doctorId,
      },
    };

    const bootstrap = await buildBootstrapPayload(signedInIdentity);
    const res = NextResponse.json({ user: signedInIdentity.user, bootstrap });
    setAuthCookie(res, userDoc.id);
    return res;
  });
}
