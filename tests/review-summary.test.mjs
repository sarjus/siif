import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/review-summary.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { consolidateCompanyReviews } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('consolidates submitted ratings by company with equal weight per rated reviewer', () => {
  const base = {
    application_id: 'company-1',
    business_name: 'Test company',
    lead_name: 'Test founder',
    reviewed_at: null,
    review_status: 'completed',
  };
  const [company, pending] = consolidateCompanyReviews([
    {
      ...base, assignment_id: 'a', reviewer_name: 'Reviewer A',
      review_comments: JSON.stringify({
        __structured: true,
        innovationLevel: { score: 5, remarks: 'Original concept' },
        technicalFeasibility: { score: 3 },
        marketPotential: { score: 0 },
        businessFeedback: { risks: 'Funding dependency' },
        recommendation: 'recommended',
      }),
    },
    {
      ...base, assignment_id: 'b', reviewer_name: 'Reviewer B',
      review_comments: JSON.stringify({ __structured: true, innovationLevel: { score: 2 } }),
    },
    { ...base, assignment_id: 'c', reviewer_name: 'Reviewer C', review_comments: 'Legacy comment' },
    { ...base, assignment_id: 'd', reviewer_name: 'Reviewer D', review_status: 'in_progress', review_comments: 'Draft' },
    { ...base, application_id: 'company-2', assignment_id: 'e', reviewer_name: 'Reviewer A', review_status: 'pending', review_comments: null },
  ]);

  assert.equal(company.assigned, 4);
  assert.equal(company.reviews.length, 3);
  assert.equal(company.rated, 2);
  assert.equal(company.average, 3);
  assert.deepEqual(company.criteria.map(({ key, average, rated }) => [key, average, rated]), [
    ['innovationLevel', 3.5, 2], ['technicalFeasibility', 3, 1],
  ]);
  assert.equal(company.reviews[0].criteria[0].remarks, 'Original concept');
  assert.equal(company.reviews[0].feedback[0].statements[0].text, 'Funding dependency');
  assert.equal(company.reviews[0].recommendation, 'Recommended');
  assert.equal(company.reviews[2].finalComment, 'Legacy comment');
  assert.equal(pending.assigned, 1);
  assert.deepEqual(pending.reviews, []);
  assert.equal(pending.average, null);
});
