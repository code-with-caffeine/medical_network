import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { DoctorModel, type DoctorDoc } from '@/lib/models';

export async function GET() {
  return withSession(async () => {
    const docs = await DoctorModel.find({}, { _id: 0 }).sort({ createdAt: 1 }).lean<DoctorDoc[]>();
    const doctors: Record<string, Omit<DoctorDoc, 'leads' | 'ownerKey' | 'createdAt'>> = {};
    const leads: Record<string, number> = {};
    for (const d of docs) {
      doctors[d.id] = {
        id: d.id,
        name: d.name,
        spec: d.spec,
        city: d.city,
        status: d.status,
        accepting: d.accepting,
        licence: d.licence,
      };
      if (d.leads > 0) leads[d.id] = d.leads;
    }
    return NextResponse.json({ doctors, leads });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const spec = typeof body?.spec === 'string' ? body.spec.trim() : '';
    const city = typeof body?.city === 'string' ? body.city.trim() : '';
    const licence = typeof body?.licence === 'string' ? body.licence.trim() : '';

    if (name.length < 3 || !spec || !city) {
      return badRequest('Name, specialty, and city are required.');
    }
    if (!/^[A-Za-z0-9-]{6,}$/.test(licence)) {
      return badRequest('Licence number needs at least 6 letters, digits, or dashes.');
    }

    const id = typeof body?.id === 'string' && body.id.trim() ? body.id.trim() : `d${Date.now()}`;
    const created = await DoctorModel.create({
      id,
      name,
      spec,
      city,
      licence,
      status: 'pending',
      accepting: true,
      leads: 0,
      ownerKey: identity.ownerKey,
      createdAt: Date.now(),
    });

    return NextResponse.json(
      {
        doctor: {
          id: created.id,
          name: created.name,
          spec: created.spec,
          city: created.city,
          licence: created.licence,
          status: created.status,
          accepting: created.accepting,
        },
      },
      { status: 201 }
    );
  });
}
