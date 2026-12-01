import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { hashPassword, mergeAnonToUser, setAuthCookie } from '@/lib/auth';
import { UserModel } from '@/lib/models';
import { buildBootstrapPayload } from '@/lib/seed';

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const role = body?.role === 'doctor' ? 'doctor' : 'patient';

    if (name.length < 2) return badRequest('Name must be at least 2 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest('Enter a valid email address.');
    if (password.length < 6) return badRequest('Password must be at least 6 characters.');

    const existing = await UserModel.findOne({ email }).lean();
    if (existing) return badRequest('An account with this email already exists.', 409);

    const userId = `u_${crypto.randomUUID()}`;
    const userDoc = await UserModel.create({
      id: userId,
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      doctorId: null,
      createdAt: Date.now(),
    });

    const userOwnerKey = `user:${userId}`;
    await mergeAnonToUser(identity.anonOwnerKey, userOwnerKey);

    const signedInIdentity = {
      ...identity,
      userId,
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
    const res = NextResponse.json({ user: signedInIdentity.user, bootstrap }, { status: 201 });
    setAuthCookie(res, userId);
    return res;
  });
}
