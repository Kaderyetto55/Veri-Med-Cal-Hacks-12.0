// Turns model scores into an answer a person can act on.
//
// A score is how likely the medicine is to be authentic, from 0 to 1.
// null means "nothing checked this", which is different from a low score.

export type Verdict = 'authentic' | 'counterfeit' | 'unknown';

export interface ModelScores {
  packaging: number | null;
  pill: number | null;
  batchCode: number | null;
}

export interface Decision {
  verdict: Verdict;
  // How sure we are of the verdict. null when the verdict is "unknown".
  confidence: number | null;
  reason: string;
}

// Packaging counts for a little more than the other two checks.
const WEIGHTS = { packaging: 0.4, pill: 0.3, batchCode: 0.3 };

const isScore = (value: number | null): value is number =>
  value !== null && Number.isFinite(value) && value >= 0 && value <= 1;

// `threshold` is the score needed to call a medicine authentic (0.7 by default).
// The same distance from the other end (0.3) is needed to call it counterfeit.
// Anything in between is too close to call.
export function decideVerdict(
  scores: ModelScores,
  combinedScore: number | null,
  threshold = 0.7
): Decision {
  let score = combinedScore;

  if (!isScore(score)) {
    // No combined score, so average whichever checks ran.
    let total = 0;
    let weight = 0;
    for (const key of ['packaging', 'pill', 'batchCode'] as const) {
      const value = scores[key];
      if (isScore(value)) {
        total += value * WEIGHTS[key];
        weight += WEIGHTS[key];
      }
    }
    if (weight === 0) {
      return {
        verdict: 'unknown',
        confidence: null,
        reason: 'No trained model checked this photo.',
      };
    }
    score = total / weight;
  }

  if (score >= threshold) {
    return { verdict: 'authentic', confidence: score, reason: 'The checks that ran look like the real product.' };
  }
  if (score <= 1 - threshold) {
    return { verdict: 'counterfeit', confidence: 1 - score, reason: 'The checks that ran do not look like the real product.' };
  }
  return { verdict: 'unknown', confidence: null, reason: 'The checks that ran were too close to call.' };
}
