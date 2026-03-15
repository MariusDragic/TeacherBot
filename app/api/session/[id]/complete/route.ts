import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

// POST /api/session/[id]/complete — mark session as completed
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const sessionId = parseInt(id, 10);
        if (isNaN(sessionId)) {
            return NextResponse.json({ error: 'Invalid session ID' }, { status: 400 });
        }

        // Calculate totals from answers
        const answers = await prisma.trainingAnswer.findMany({
            where: { sessionId },
        });

        const totalScore = answers.reduce((sum, a) => sum + a.score, 0);
        const totalQuestions = answers.length;
        const percentage = totalQuestions > 0
            ? Math.round((totalScore / totalQuestions) * 100)
            : 0;

        // Update session
        const session = await prisma.trainingSession.update({
            where: { id: sessionId },
            data: {
                completedAt: new Date(),
                totalScore,
                percentage,
                totalQuestions,
            },
        });

        // Get best score
        const bestSession = await prisma.trainingSession.findFirst({
            where: { completedAt: { not: null } },
            orderBy: { percentage: 'desc' },
        });

        return NextResponse.json({
            ...session,
            bestScore: bestSession?.percentage ?? percentage,
            isBestScore: bestSession?.id === session.id,
        });
    } catch (error) {
        console.error('POST /api/session/[id]/complete error:', error);
        return NextResponse.json({ error: 'Failed to complete session' }, { status: 500 });
    }
}
