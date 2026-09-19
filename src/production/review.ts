export type ReviewDecision = "approved" | "rejected" | "changes_requested";

export interface HumanReview {
  reviewId: string;
  subjectId: string;
  reviewerId: string;
  decision: ReviewDecision;
  decidedAt: string;
  rationale: string;
}

export function requireHumanApproval(
  reviews: readonly HumanReview[],
  subjectId: string
): HumanReview {
  const approved = reviews.find(
    review => review.subjectId === subjectId && review.decision === "approved"
  );
  if (!approved) {
    throw new Error(`No human approval for ${subjectId}`);
  }
  if (!approved.rationale.trim()) {
    throw new Error("Human approval must preserve rationale");
  }
  return approved;
}
