import { NextResponse } from 'next/server';
import { withSession } from '@/lib/api-helpers';
import { rank } from '@/lib/data';
import { CaseModel, DoctorModel, ReportModel, UserStateModel, type CaseDoc, type DoctorDoc, type ReportDoc } from '@/lib/models';

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const rawList = Array.isArray(body?.symptoms) ? body.symptoms : [];
    const symptoms = Array.from(new Set(rawList.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)));
    const count = body?.count !== false;

    const searched = symptoms.length ? symptoms : null;

    await UserStateModel.updateOne(
      { ownerKey: identity.ownerKey },
      { $set: { picked: symptoms, searched } },
      { upsert: true }
    );

    if (searched && count) {
      const [caseDocs, doctorDocs, openReports] = await Promise.all([
        CaseModel.find({}, { _id: 0 }).lean<CaseDoc[]>(),
        DoctorModel.find({}, { _id: 0 }).lean<DoctorDoc[]>(),
        ReportModel.find({ status: 'open' }, { _id: 0 }).lean<ReportDoc[]>(),
      ]);

      const doctorsMap: Record<string, DoctorDoc> = {};
      for (const d of doctorDocs) doctorsMap[d.id] = d;
      const hidden = new Set(openReports.map((r) => r.caseId));
      const clientCases = caseDocs.map((c) => ({
        ...c,
        mine: c.ownerKey === identity.ownerKey && c.src === 'patient',
      }));

      const matched = rank(searched, clientCases, doctorsMap, hidden) as Array<CaseDoc & { s: number }>;
      const docIds = Array.from(
        new Set(matched.filter((x) => x.src === 'doctor' && x.doc).map((x) => x.doc as string))
      );

      if (docIds.length) {
        await DoctorModel.updateMany({ id: { $in: docIds } }, { $inc: { leads: 1 } });
      }
    }

    const updatedDoctors = await DoctorModel.find({ leads: { $gt: 0 } }, { id: 1, leads: 1, _id: 0 }).lean();
    const leads: Record<string, number> = {};
    for (const d of updatedDoctors) {
      leads[d.id] = d.leads;
    }

    return NextResponse.json({ picked: symptoms, searched, leads });
  });
}
