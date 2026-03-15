import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { answerSubmissionSchema } from '@/lib/validators';
import { gradeAnswer } from '@/lib/grading/grader';

// POST /api/session/[id]/answer — submit an answer for grading
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const sessionId = parseInt(id, 10);
        if (isNaN(sessionId)) {
            return NextResponse.json({ error: 'Invalid session ID' }, { status: 400 });
        }

        // Verify session exists
        const session = await prisma.trainingSession.findUnique({
            where: { id: sessionId },
        });
        if (!session) {
            return NextResponse.json({ error: 'Session not found' }, { status: 404 });
        }

        const body = await request.json();
        const validated = answerSubmissionSchema.parse(body);

        // Get the vocabulary entry for accepted variants
        const entry = await prisma.vocabularyEntry.findUnique({
            where: { id: validated.vocabularyEntryId },
        });
        const acceptedVariants = entry
            ? (JSON.parse(entry.acceptedVariants) as string[])
            : [];

        // Get grading settings
        const settings = await prisma.settings.findUnique({ where: { id: 1 } });

        // Grade the answer
        const result = await gradeAnswer(
            validated.promptFrench,
            validated.expectedEnglish,
            acceptedVariants,
            validated.userAnswer,
            {
                useSemanticGrading: settings?.useSemanticGrading ?? true,
                strictness: (settings?.gradingStrictness as 'strict' | 'balanced' | 'lenient') ?? 'balanced',
                mistralModel: settings?.mistralModel ?? 'mistral-small-latest',
            }
        );

        // Save the answer
        const answer = await prisma.trainingAnswer.create({
            data: {
                sessionId,
                vocabularyEntryId: validated.vocabularyEntryId,
                questionIndex: validated.questionIndex,
                promptFrench: validated.promptFrench,
                expectedEnglish: validated.expectedEnglish,
                userAnswer: validated.userAnswer,
                score: result.score,
                verdict: result.verdict,
                explanation: result.explanation,
                matchedTarget: result.matchedTarget,
            },
        });

        return NextResponse.json({
            ...answer,
            deterministicScore: result.deterministicScore,
            llmScore: result.llmScore,
            method: result.method,
            acceptedVariants: settings?.showAcceptedVariants ? acceptedVariants : undefined,
        }, { status: 201 });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('POST /api/session/[id]/answer error:', error);
        return NextResponse.json({ error: 'Failed to grade answer' }, { status: 500 });
    }
}
