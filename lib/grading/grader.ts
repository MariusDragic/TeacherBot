/**
 * Hybrid grading engine: deterministic similarity + Mistral semantic evaluation.
 */

import { findBestMatch, deterministicScore, type SimilarityResult } from './similarity';
import { evaluateWithMistral, type MistralGradingResult } from './mistral';
import { normalizeText } from './normalize';

export interface GradingResult {
    score: number;
    verdict: string;
    explanation: string;
    matchedTarget: string;
    deterministicScore: number;
    llmScore: number | null;
    method: 'deterministic' | 'hybrid';
}

interface GradingOptions {
    useSemanticGrading: boolean;
    strictness: 'strict' | 'balanced' | 'lenient';
    mistralModel: string;
}

/** Map verdict string to a human-readable explanation prefix */
function verdictExplanation(verdict: string, score: number): string {
    switch (verdict) {
        case 'exact': return 'Exact match!';
        case 'acceptable_variant': return 'Accepted variant.';
        case 'close_synonym': return 'Close synonym.';
        case 'partially_correct': return 'Partially correct.';
        case 'wrong': return 'Incorrect answer.';
        default:
            if (score >= 0.9) return 'Very close answer.';
            if (score >= 0.7) return 'Close answer.';
            if (score >= 0.5) return 'Partially correct.';
            return 'Incorrect answer.';
    }
}

/** Map deterministic similarity to a verdict string */
function deterministicVerdict(sim: SimilarityResult, detScore: number): string {
    if (sim.isExact || sim.isPunctuationOnly || detScore >= 1.0) return 'exact';
    if (detScore >= 0.9) return 'acceptable_variant';
    if (detScore >= 0.8) return 'close_synonym';
    if (detScore >= 0.5) return 'partially_correct';
    return 'wrong';
}

/** Fuse deterministic and LLM scores */
function fuseScores(
    detScore: number,
    llmResult: MistralGradingResult | null,
    similarity: SimilarityResult
): { score: number; verdict: string; explanation: string; matchedTarget: string } {
    // If no LLM result, use deterministic only
    if (!llmResult) {
        const verdict = deterministicVerdict(similarity, detScore);
        return {
            score: detScore,
            verdict,
            explanation: verdictExplanation(verdict, detScore),
            matchedTarget: similarity.matchedTarget,
        };
    }

    // If deterministic says exact match, trust it
    if (similarity.isExact || similarity.isPunctuationOnly) {
        return {
            score: 1.0,
            verdict: 'exact',
            explanation: 'Exact match!',
            matchedTarget: similarity.matchedTarget,
        };
    }

    // If deterministic similarity is very high (>=0.95), don't let LLM lower it much
    if (similarity.score >= 0.95) {
        const score = Math.max(0.9, llmResult.score);
        return {
            score: Math.round(score * 10) / 10,
            verdict: llmResult.verdict === 'wrong' ? 'acceptable_variant' : llmResult.verdict,
            explanation: llmResult.explanation,
            matchedTarget: llmResult.matched_target || similarity.matchedTarget,
        };
    }

    // For mid-range deterministic scores, use weighted average
    // LLM is more trusted for semantic evaluation
    const weight = 0.35; // deterministic weight
    const fusedRaw = detScore * weight + llmResult.score * (1 - weight);

    // Apply guardrails: don't differ by more than 0.3 from either score
    let fused = fusedRaw;
    if (Math.abs(fused - detScore) > 0.3) {
        fused = detScore + Math.sign(fused - detScore) * 0.3;
    }

    const finalScore = Math.round(Math.min(1, Math.max(0, fused)) * 10) / 10;

    return {
        score: finalScore,
        verdict: llmResult.verdict,
        explanation: llmResult.explanation,
        matchedTarget: llmResult.matched_target || similarity.matchedTarget,
    };
}

/** Main grading function */
export async function gradeAnswer(
    frenchPrompt: string,
    expectedEnglish: string,
    acceptedVariants: string[],
    userAnswer: string,
    options: GradingOptions
): Promise<GradingResult> {
    // Skip if user answer is empty
    if (!normalizeText(userAnswer)) {
        return {
            score: 0.0,
            verdict: 'wrong',
            explanation: 'No answer provided.',
            matchedTarget: expectedEnglish,
            deterministicScore: 0.0,
            llmScore: null,
            method: 'deterministic',
        };
    }

    // Step 1: Deterministic similarity
    const similarity = findBestMatch(userAnswer, expectedEnglish, acceptedVariants);
    const detScore = deterministicScore(similarity);

    // If exact match deterministically, no need for LLM
    if (similarity.isExact || similarity.isPunctuationOnly) {
        return {
            score: 1.0,
            verdict: 'exact',
            explanation: 'Exact match!',
            matchedTarget: similarity.matchedTarget,
            deterministicScore: 1.0,
            llmScore: null,
            method: 'deterministic',
        };
    }

    // Step 2: If semantic grading is enabled and score is not obviously 1.0 or 0.0
    let llmResult: MistralGradingResult | null = null;
    if (options.useSemanticGrading) {
        try {
            llmResult = await evaluateWithMistral(
                frenchPrompt,
                expectedEnglish,
                acceptedVariants,
                userAnswer,
                options.strictness,
                options.mistralModel
            );
        } catch (error) {
            console.error('Mistral grading failed, falling back to deterministic:', error);
        }
    }

    // Step 3: Fuse scores
    const fused = fuseScores(detScore, llmResult, similarity);

    return {
        score: fused.score,
        verdict: fused.verdict,
        explanation: fused.explanation,
        matchedTarget: fused.matchedTarget,
        deterministicScore: detScore,
        llmScore: llmResult?.score ?? null,
        method: llmResult ? 'hybrid' : 'deterministic',
    };
}
