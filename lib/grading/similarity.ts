/**
 * Deterministic string similarity using Levenshtein distance.
 */

import { normalizeText, isExactMatch, isPunctuationDifference } from './normalize';

/** Calculate Levenshtein distance between two strings */
function levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b[i - 1] === a[j - 1]) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    matrix[i][j - 1] + 1,     // insertion
                    matrix[i - 1][j] + 1      // deletion
                );
            }
        }
    }

    return matrix[b.length][a.length];
}

/** Calculate similarity ratio between two strings (0.0 to 1.0) */
export function similarityRatio(a: string, b: string): number {
    const normA = normalizeText(a);
    const normB = normalizeText(b);

    if (normA === normB) return 1.0;
    if (normA.length === 0 && normB.length === 0) return 1.0;
    if (normA.length === 0 || normB.length === 0) return 0.0;

    const distance = levenshteinDistance(normA, normB);
    const maxLen = Math.max(normA.length, normB.length);
    return 1.0 - distance / maxLen;
}

export interface SimilarityResult {
    score: number;
    matchedTarget: string;
    isExact: boolean;
    isPunctuationOnly: boolean;
}

/** Compare user answer against expected answer and all accepted variants */
export function findBestMatch(
    userAnswer: string,
    mainAnswer: string,
    acceptedVariants: string[] = []
): SimilarityResult {
    const targets = [mainAnswer, ...acceptedVariants];
    let bestScore = 0;
    let bestTarget = mainAnswer;
    let exact = false;
    let punctuationOnly = false;

    for (const target of targets) {
        // Check exact match first
        if (isExactMatch(userAnswer, target)) {
            return {
                score: 1.0,
                matchedTarget: target,
                isExact: true,
                isPunctuationOnly: false,
            };
        }

        // Check punctuation-only difference
        if (isPunctuationDifference(userAnswer, target)) {
            punctuationOnly = true;
            bestScore = 0.95;
            bestTarget = target;
        }

        // Compute fuzzy similarity
        const sim = similarityRatio(userAnswer, target);
        if (sim > bestScore) {
            bestScore = sim;
            bestTarget = target;
            exact = false;
        }
    }

    return {
        score: bestScore,
        matchedTarget: bestTarget,
        isExact: exact,
        isPunctuationOnly: punctuationOnly,
    };
}

/** Map deterministic similarity to a grading score */
export function deterministicScore(similarity: SimilarityResult): number {
    if (similarity.isExact) return 1.0;
    if (similarity.isPunctuationOnly) return 1.0;

    const s = similarity.score;
    if (s >= 0.95) return 1.0;
    if (s >= 0.85) return 0.9;
    if (s >= 0.75) return 0.8;
    if (s >= 0.60) return 0.5;
    if (s >= 0.40) return 0.2;
    return 0.0;
}
