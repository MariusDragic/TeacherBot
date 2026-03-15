/**
 * Mistral API client for semantic answer evaluation.
 * Server-side only — never import in client components.
 */

import { Mistral } from '@mistralai/mistralai';

export interface MistralGradingResult {
    score: number;
    verdict: 'exact' | 'acceptable_variant' | 'close_synonym' | 'partially_correct' | 'wrong';
    explanation: string;
    matched_target: string;
}

function getMistralClient(): Mistral {
    const apiKey = process.env.MISTRAL_API_KEY;
    if (!apiKey || apiKey === 'your_mistral_api_key_here') {
        throw new Error('MISTRAL_API_KEY is not configured');
    }
    return new Mistral({ apiKey });
}

function buildGradingPrompt(
    frenchPrompt: string,
    expectedEnglish: string,
    acceptedVariants: string[],
    userAnswer: string,
    strictness: 'strict' | 'balanced' | 'lenient'
): string {
    const variantsStr = acceptedVariants.length > 0
        ? `Accepted variants: ${acceptedVariants.join(', ')}`
        : 'No accepted variants.';

    const strictnessGuide = {
        strict: 'Be very strict. Only give high scores for near-exact matches. Synonyms get at most 0.7. Any meaning shift = low score.',
        balanced: 'Be fair but precise. Exact or near-exact = 1.0. Close synonyms = 0.7. Partial = 0.5. Meaning drift = low.',
        lenient: 'Be somewhat lenient. Accept reasonable synonyms generously. Only penalize clearly wrong answers.',
    }[strictness];

    return `You are a strict English vocabulary grader for a French-to-English training app.

TASK: Evaluate if the user's English answer correctly translates the given French expression.

French prompt: "${frenchPrompt}"
Expected English answer: "${expectedEnglish}"
${variantsStr}
User's answer: "${userAnswer}"

GRADING RULES:
- ${strictnessGuide}
- Score must be a number between 0.0 and 1.0, rounded to one decimal place.
- 1.0 = exact or essentially exact answer
- 0.9 = tiny typo, punctuation issue, singular/plural minor difference
- 0.8 = very close wording, minor rephrasing
- 0.7 = valid synonym or near equivalent
- 0.5 = partially correct answer
- 0.2 = weak but somewhat related answer
- 0.0 = wrong answer
- If the answer changes the meaning, score MUST be low (0.2 or below).
- Do NOT be overly generous. Accuracy matters.

VERDICT must be one of: "exact", "acceptable_variant", "close_synonym", "partially_correct", "wrong"

Return ONLY valid JSON with no additional text:
{"score": <number>, "verdict": "<string>", "explanation": "<short sentence>", "matched_target": "<best matching expected answer>"}`;
}

export async function evaluateWithMistral(
    frenchPrompt: string,
    expectedEnglish: string,
    acceptedVariants: string[],
    userAnswer: string,
    strictness: 'strict' | 'balanced' | 'lenient' = 'balanced',
    model: string = 'mistral-small-latest'
): Promise<MistralGradingResult> {
    const client = getMistralClient();

    const prompt = buildGradingPrompt(
        frenchPrompt,
        expectedEnglish,
        acceptedVariants,
        userAnswer,
        strictness
    );

    const response = await client.chat.complete({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        maxTokens: 200,
        responseFormat: { type: 'json_object' },
    });

    const content = response.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
        throw new Error('Empty response from Mistral');
    }

    const parsed = JSON.parse(content);

    // Validate and clamp the result
    const score = Math.round(Math.min(1, Math.max(0, Number(parsed.score) || 0)) * 10) / 10;
    const validVerdicts = ['exact', 'acceptable_variant', 'close_synonym', 'partially_correct', 'wrong'];
    const verdict = validVerdicts.includes(parsed.verdict) ? parsed.verdict : 'wrong';

    return {
        score,
        verdict,
        explanation: String(parsed.explanation || 'No explanation provided'),
        matched_target: String(parsed.matched_target || expectedEnglish),
    };
}
