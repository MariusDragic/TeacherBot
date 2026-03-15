import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

// GET /api/stats — aggregated statistics
export async function GET() {
    try {
        // Sessions stats
        const completedSessions = await prisma.trainingSession.findMany({
            where: { completedAt: { not: null } },
            orderBy: { startedAt: 'desc' },
            include: {
                answers: {
                    orderBy: { questionIndex: 'asc' },
                },
            },
        });

        const totalSessions = completedSessions.length;
        const bestSession = completedSessions.reduce(
            (best, s) => (s.percentage > (best?.percentage ?? 0) ? s : best),
            null as (typeof completedSessions)[0] | null
        );
        const averageScore = totalSessions > 0
            ? Math.round(
                completedSessions.reduce((sum, s) => sum + s.percentage, 0) / totalSessions
            )
            : 0;

        // Recent sessions (last 10)
        const recentSessions = completedSessions.slice(0, 10).map((s) => ({
            id: s.id,
            startedAt: s.startedAt,
            completedAt: s.completedAt,
            totalQuestions: s.totalQuestions,
            totalScore: s.totalScore,
            percentage: s.percentage,
            answersCount: s.answers.length,
        }));

        // Per-word performance from all answers
        const allAnswers = await prisma.trainingAnswer.findMany({
            include: { vocabularyEntry: true },
        });

        const wordPerformance = new Map<
            number,
            {
                id: number;
                french: string;
                english: string;
                attempts: number;
                totalScore: number;
                failCount: number;
                lastSeen: Date;
            }
        >();

        for (const answer of allAnswers) {
            const existing = wordPerformance.get(answer.vocabularyEntryId);
            if (existing) {
                existing.attempts++;
                existing.totalScore += answer.score;
                if (answer.score < 0.5) existing.failCount++;
                if (answer.createdAt > existing.lastSeen) {
                    existing.lastSeen = answer.createdAt;
                }
            } else {
                wordPerformance.set(answer.vocabularyEntryId, {
                    id: answer.vocabularyEntryId,
                    french: answer.promptFrench,
                    english: answer.expectedEnglish,
                    attempts: 1,
                    totalScore: answer.score,
                    failCount: answer.score < 0.5 ? 1 : 0,
                    lastSeen: answer.createdAt,
                });
            }
        }

        const wordStats = Array.from(wordPerformance.values())
            .map((w) => ({
                ...w,
                averageScore: Math.round((w.totalScore / w.attempts) * 100) / 100,
            }))
            .sort((a, b) => a.averageScore - b.averageScore);

        return NextResponse.json({
            totalSessions,
            bestScore: bestSession?.percentage ?? 0,
            averageScore,
            recentSessions,
            wordStats,
            hardestWords: wordStats.slice(0, 5),
            easiestWords: [...wordStats].reverse().slice(0, 5),
        });
    } catch (error) {
        console.error('GET /api/stats error:', error);
        return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
    }
}
