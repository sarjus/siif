const criteria = [
  ['innovationLevel', 'Innovation Level'],
  ['technicalFeasibility', 'Technical Feasibility'],
  ['teamCapability', 'Team Capability'],
  ['marketPotential', 'Market Potential'],
  ['scalability', 'Scalability'],
  ['commitmentLevel', 'Commitment Level'],
  ['resourceFit', 'Resource Fit with SIIF'],
  ['researchDepth', 'Research Depth'],
  ['studentInclusion', 'Student Inclusion'],
  ['nocCompliance', 'NOC Compliance'],
  ['conflictOfInterestRisk', 'Conflict of Interest Risk'],
  ['coachability', 'Coachability'],
  ['prototypeProgress', 'Prototype Progress'],
  ['learningPotential', 'Learning Potential'],
  ['productReadiness', 'Product Readiness'],
  ['revenuePotential', 'Revenue Potential'],
  ['executionRecord', 'Execution Record'],
  ['strategicFit', 'Strategic Fit with SIIF'],
] as const;

const feedbackSections = [
  ['businessFeedback', 'Business & Innovation'],
  ['teamFeedback', 'Team'],
  ['marketFeedback', 'Market & Growth'],
] as const;

const feedbackFields = [
  ['strengths', 'Strengths'],
  ['weaknesses', 'Weaknesses'],
  ['risks', 'Risks'],
  ['suggestions', 'Suggestions'],
] as const;

const recommendations = new Map([
  ['strongly_recommended', 'Strongly Recommended'],
  ['recommended', 'Recommended'],
  ['recommended_with_conditions', 'Recommended with Conditions'],
  ['needs_improvement', 'Needs Improvement Before Admission'],
  ['rejected', 'Rejected'],
]);

type CriterionKey = typeof criteria[number][0];

export interface ReviewSummaryRow {
  application_id: string;
  business_name: string | null;
  lead_name: string | null;
  assignment_id: string;
  reviewer_name: string;
  review_status: string;
  review_comments: string | null;
  reviewed_at: string | null;
}

type CriterionRating = { key: CriterionKey; label: string; score: number | null; remarks: string };
type Statement = { label: string; text: string };

export type SubmittedReview = {
  id: string;
  reviewer: string;
  reviewedAt: string | null;
  recommendation: string;
  finalComment: string;
  feedback: { label: string; statements: Statement[] }[];
  criteria: CriterionRating[];
  average: number | null;
};

export type CompanyReviewSummary = {
  id: string;
  name: string;
  leadName: string | null;
  assigned: number;
  reviews: SubmittedReview[];
  criteria: { key: CriterionKey; label: string; average: number | null; rated: number }[];
  average: number | null;
  rated: number;
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

const asText = (value: unknown) => typeof value === 'string' ? value.trim() : '';

const average = (scores: number[]) =>
  scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;

function readReview(row: ReviewSummaryRow): SubmittedReview {
  const comments = asText(row.review_comments);
  let assessment: Record<string, unknown> = {};
  try {
    assessment = asRecord(JSON.parse(comments));
  } catch {
    // Older reviews stored their comments as plain text.
  }
  const structured = assessment.__structured === true;
  const ratings = structured ? criteria.map(([key, label]) => {
    const { score, remarks } = asRecord(assessment[key]);
    return {
      key,
      label,
      score: typeof score === 'number' && Number.isInteger(score) && score >= 1 && score <= 5 ? score : null,
      remarks: asText(remarks),
    };
  }).filter(({ score, remarks }) => score !== null || remarks) : [];
  const feedback = structured ? feedbackSections.map(([key, label]) => {
    const section = asRecord(assessment[key]);
    const statements = feedbackFields.map(([field, label]) => ({ label, text: asText(section[field]) }));
    return { label, statements: statements.filter(({ text }) => text) };
  }).filter(({ statements }) => statements.length) : [];
  const recommendation = structured ? asText(assessment.recommendation) : '';

  return {
    id: row.assignment_id,
    reviewer: row.reviewer_name,
    reviewedAt: row.reviewed_at,
    recommendation: recommendations.get(recommendation) ?? recommendation.replaceAll('_', ' '),
    finalComment: structured ? asText(assessment.finalComment) : comments,
    feedback,
    criteria: ratings,
    average: average(ratings.flatMap(({ score }) => score === null ? [] : [score])),
  };
}

export function consolidateCompanyReviews(rows: ReviewSummaryRow[]): CompanyReviewSummary[] {
  const companies = new Map<string, CompanyReviewSummary>();
  for (const row of rows) {
    let company = companies.get(row.application_id);
    if (!company) {
      company = {
        id: row.application_id,
        name: asText(row.business_name) || 'Unnamed company',
        leadName: row.lead_name,
        assigned: 0,
        reviews: [],
        criteria: [],
        average: null,
        rated: 0,
      };
      companies.set(row.application_id, company);
    }
    company.assigned += 1;
    if (row.review_status === 'completed') company.reviews.push(readReview(row));
  }

  for (const company of companies.values()) {
    const scores = company.reviews.flatMap(({ average }) => average === null ? [] : [average]);
    company.average = average(scores);
    company.rated = scores.length;
    company.criteria = criteria.flatMap(([key, label]) => {
      const scores = company.reviews.flatMap((review) => {
        const score = review.criteria.find((rating) => rating.key === key)?.score;
        return score == null ? [] : [score];
      });
      return scores.length ? [{ key, label, average: average(scores), rated: scores.length }] : [];
    });
  }
  return [...companies.values()];
}
