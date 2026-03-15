import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { shuffle } from '@/lib/utils/shuffle';

// GET /api/session — list all sessions
export async function GET() {
    try {
        const sessions = await prisma.trainingSession.findMany({
            orderBy: { startedAt: 'desc' },
            include: {
                _count: { select: { answers: true } },
            },
        });

        return NextResponse.json(sessions);
    } catch (error) {
        console.error('GET /api/session error:', error);
        return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
    }
}

// POST /api/session — start a new training session
export async function POST(request: NextRequest) {
    try {
        const body = await request.json().catch(() => ({}));
        const retryEntryIds: number[] | undefined = body.retryEntryIds;

        // Get settings
        const settings = await prisma.settings.findUnique({ where: { id: 1 } });
        const sessionSize = settings?.sessionSize ?? 15;

        let entries;
        if (retryEntryIds && retryEntryIds.length > 0) {
            // Retry mode: select specific entries
            entries = await prisma.vocabularyEntry.findMany({
                where: { id: { in: retryEntryIds } },
            });
        } else {
            // Normal mode: select random entries
            entries = await prisma.vocabularyEntry.findMany();
        }

        if (entries.length === 0) {
            return NextResponse.json(
                { error: 'No vocabulary entries available. Add some entries first.' },
                { status: 400 }
            );
        }

        // Shuffle and limit to session size
        const shuffled = shuffle(entries);
        const selected = shuffled.slice(0, sessionSize);

        // Create the session
        const session = await prisma.trainingSession.create({
            data: {
                totalQuestions: selected.length,
            },
        });

        // Return session info with questions
        const questions = selected.map((entry, index) => ({
            questionIndex: index,
            vocabularyEntryId: entry.id,
            french: entry.french,
            english: entry.english,
            acceptedVariants: JSON.parse(entry.acceptedVariants) as string[],
            example: entry.example,
            tips: entry.tips,
        }));

        return NextResponse.json({
            sessionId: session.id,
            totalQuestions: selected.length,
            isReducedSession: entries.length < sessionSize,
            availableEntries: entries.length,
            questions,
        }, { status: 201 });
    } catch (error) {
        console.error('POST /api/session error:', error);
        return NextResponse.json({ error: 'Failed to start session' }, { status: 500 });
    }
}
