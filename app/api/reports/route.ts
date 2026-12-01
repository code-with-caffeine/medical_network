import { NextResponse } from 'next/server';
import { badRequest, withSession } from '@/lib/api-helpers';
import { ReportModel, type ReportDoc } from '@/lib/models';

export async function GET() {
  return withSession(async () => {
    const reports = await ReportModel.find({}, { _id: 0 }).sort({ ts: -1 }).lean<ReportDoc[]>();
    return NextResponse.json({ reports });
  });
}

export async function POST(request: Request) {
  return withSession(async (identity) => {
    const body = await request.json().catch(() => null);
    const caseId = Number(body?.caseId);
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    const id = typeof body?.id === 'number' && Number.isFinite(body.id) ? body.id : Date.now();
    const ts = typeof body?.ts === 'number' && Number.isFinite(body.ts) ? body.ts : id;

    if (!Number.isFinite(caseId) || !reason) {
      return badRequest('Case ID and reason are required.');
    }

    const report = await ReportModel.create({
      id,
      ownerKey: identity.ownerKey,
      caseId,
      reason,
      status: 'open',
      ts,
    });

    return NextResponse.json(
      {
        report: {
          id: report.id,
          caseId: report.caseId,
          reason: report.reason,
          status: report.status,
          ts: report.ts,
        },
      },
      { status: 201 }
    );
  });
}
