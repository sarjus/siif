import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { getMysqlPool } from '@/lib/mysql';
import { consolidateCompanyReviews, type ReviewSummaryRow } from '@/lib/review-summary';
import { requireAdmin } from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  try {
    const { response } = await requireAdmin(request);
    if (response) return response;

    const [rows] = await getMysqlPool().execute<(RowDataPacket & ReviewSummaryRow)[]>(`
      SELECT a.id AS application_id, a.business_name, a.lead_name, r.name AS reviewer_name,
             x.id AS assignment_id, x.review_status, x.reviewed_at,
             CASE WHEN x.review_status = 'completed' THEN x.review_comments END AS review_comments
      FROM application_assignments x
      JOIN applications a ON a.id = x.application_id
      JOIN reviewers r ON r.id = x.reviewer_id
      ORDER BY a.business_name, a.id, x.reviewed_at DESC, r.name, x.id
    `);

    return NextResponse.json({ companies: consolidateCompanyReviews(rows) }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Could not load consolidated reviews:', error);
    return NextResponse.json({ error: 'Could not load consolidated reviews.' }, { status: 500 });
  }
}
