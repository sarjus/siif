'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminShell from '@/components/AdminShell';
import { Card } from '@/components/ui/card';
import { FeedbackIcon } from '@/components/icons/feedback';
import { database, formatApplicationNumber } from '@/lib/database';
import type { CompanyReviewSummary, SubmittedReview } from '@/lib/review-summary';

const rating = (value: number | null) => value === null ? '—' : `${value.toFixed(1)}/5`;

function ReviewStatements({ review }: { review: SubmittedReview }) {
  const remarks = review.criteria.filter((criterion) => criterion.remarks);

  return (
    <Card className="gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900">{review.reviewer}</h3>
          {review.reviewedAt && <p className="text-sm text-slate-600">Submitted {review.reviewedAt.slice(0, 10)}</p>}
        </div>
        {review.recommendation && (
          <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-800">
            {review.recommendation}
          </span>
        )}
      </div>

      {review.finalComment && (
        <div className="rounded-lg bg-slate-50 p-4">
          <h4 className="text-sm font-bold text-slate-900">Final comment</h4>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{review.finalComment}</p>
        </div>
      )}
      {review.feedback.map(({ label, statements }) => (
        <section key={label}>
          <h4 className="text-sm font-bold text-slate-900">{label}</h4>
          <dl className="mt-2 grid gap-3 sm:grid-cols-2">
            {statements.map((statement) => (
              <div key={statement.label} className="min-w-0">
                <dt className="text-xs font-semibold text-slate-600">{statement.label}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{statement.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {remarks.length > 0 && (
        <section>
          <h4 className="text-sm font-bold text-slate-900">Rating remarks</h4>
          <dl className="mt-2 space-y-2">
            {remarks.map(({ key, label, remarks }) => (
              <div key={key}>
                <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{remarks}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {!review.finalComment && review.feedback.length === 0 && remarks.length === 0 && (
        <p className="text-sm text-slate-600">No written statements were submitted.</p>
      )}
    </Card>
  );
}

function CompanyReviewDetails({ company }: { company: CompanyReviewSummary }) {
  return (
    <section aria-labelledby="review-company-name" className="min-w-0 space-y-5">
      <Card className="gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="review-company-name" className="break-words text-xl font-bold text-slate-900">{company.name}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {formatApplicationNumber(company.id)}{company.leadName ? ` · ${company.leadName}` : ''}
            </p>
          </div>
          <Link href={`/admin/applications/${company.id}`} className="text-sm font-semibold text-rose-800 underline underline-offset-4">
            Open application
          </Link>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-sm">
          <p><strong>{company.reviews.length} of {company.assigned}</strong> reviews completed</p>
          {company.average !== null && <p>Average rating <strong>{rating(company.average)}</strong> from {company.rated} rated {company.rated === 1 ? 'review' : 'reviews'}</p>}
        </div>
      </Card>

      {company.reviews.length ? (
        <>
          <Card className="gap-3 p-5">
            <h3 className="font-bold text-slate-900">Ratings by criterion</h3>
            {company.criteria.length ? (
              <>
                <p className="text-sm text-slate-600">Only submitted ratings count. Numbers in parentheses show how many reviewers rated each criterion. The overall average gives each rated reviewer equal weight.</p>
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Ratings comparison">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="bg-slate-50 text-slate-700">
                      <tr>
                        <th scope="col" className="px-3 py-2">Criterion</th>
                        <th scope="col" className="px-3 py-2">Average</th>
                        {company.reviews.map((review) => (
                          <th key={review.id} scope="col" className="min-w-24 px-3 py-2">{review.reviewer}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {company.criteria.map(({ key, label, average, rated }) => (
                        <tr key={key} className="border-b border-slate-100">
                          <th scope="row" className="min-w-36 px-3 py-2 font-medium text-slate-800">{label}</th>
                          <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-900">
                            {rating(average)} <span className="text-xs font-normal text-slate-600">({rated})</span>
                          </td>
                          {company.reviews.map((review) => {
                            const score = review.criteria.find((criterion) => criterion.key === key)?.score;
                            return <td key={review.id} className="whitespace-nowrap px-3 py-2">{score == null ? '—' : `${score}/5`}</td>;
                          })}
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-semibold">
                        <th scope="row" className="px-3 py-2">Overall</th>
                        <td className="whitespace-nowrap px-3 py-2">{rating(company.average)}</td>
                        {company.reviews.map((review) => (
                          <td key={review.id} className="whitespace-nowrap px-3 py-2">{rating(review.average)}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            ) : <p className="text-sm text-slate-600">The completed reviews contain no numeric ratings.</p>}
          </Card>
          <section aria-labelledby="review-statements" className="space-y-3">
            <h3 id="review-statements" className="text-lg font-bold text-slate-900">Review statements</h3>
            {company.reviews.map((review) => <ReviewStatements key={review.id} review={review} />)}
          </section>
        </>
      ) : (
        <Card className="p-5 text-sm text-slate-600">No reviews have been completed for this company yet.</Card>
      )}
    </section>
  );
}

export default function ReviewSummaryPage() {
  const router = useRouter();
  const [companies, setCompanies] = useState<CompanyReviewSummary[]>([]);
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [session, response] = await Promise.all([
          database.auth.getSession(),
          fetch('/api/admin/review-summary', { signal: controller.signal, cache: 'no-store' }),
        ]);
        if (controller.signal.aborted) return;
        if (response.status === 401 && !session.error && !session.data.session) {
          router.replace('/login');
          return;
        }
        if (response.status === 401) throw new Error('An admin account is required to view consolidated reviews.');
        if (!response.ok) throw new Error('Could not load consolidated reviews. Refresh the page to try again.');
        const data: { companies: CompanyReviewSummary[] } = await response.json();
        if (!controller.signal.aborted) {
          setUserEmail(session.data?.session?.user.email || '');
          setCompanies(data.companies);
        }
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Could not load consolidated reviews.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [router]);

  const search = query.trim().toLowerCase();
  const matches = companies.filter((company) =>
    [company.name, company.leadName ?? '', formatApplicationNumber(company.id)]
      .some((value) => value.toLowerCase().includes(search))
  );
  const selected = matches.find(({ id }) => id === selectedId)
    ?? matches.find(({ reviews }) => reviews.length > 0)
    ?? matches[0];

  const logout = async () => {
    await database.auth.signOut();
    router.push('/login');
  };

  return (
    <AdminShell title="Consolidated Reviews" userEmail={userEmail} onLogout={logout}>
      {loading ? (
        <p role="status" className="text-sm text-slate-600"><FeedbackIcon kind="loading" />Loading reviews…</p>
      ) : error ? (
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-sm text-rose-800">{error}</p>
      ) : companies.length === 0 ? (
        <Card className="p-5 text-sm text-slate-600">No companies have been assigned to reviewers yet.</Card>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,2fr)]">
          <Card className="gap-3 p-4">
            <label htmlFor="review-company-search" className="text-sm font-bold text-slate-900">Find a company</label>
            <input id="review-company-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="Company, founder, or application number"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus-visible:outline-rose-700" />
            <ul aria-label="Companies with reviewer assignments" className="max-h-[26rem] space-y-1 overflow-y-auto xl:max-h-[36rem]">
              {matches.map((company) => (
                <li key={company.id}>
                  <button type="button" onClick={() => setSelectedId(company.id)} aria-pressed={selected?.id === company.id}
                    className={`w-full rounded-md border p-3 text-left text-sm ${selected?.id === company.id
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-transparent text-slate-900 hover:bg-slate-50'}`}>
                    <span className="block break-words font-bold">{company.name}</span>
                    <span className="mt-1 block text-xs text-slate-600">
                      {formatApplicationNumber(company.id)} · {company.reviews.length}/{company.assigned} completed
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!selected && <p className="text-sm text-slate-600">No companies match your search.</p>}
          </Card>
          {selected && <CompanyReviewDetails company={selected} />}
        </div>
      )}
    </AdminShell>
  );
}
