import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { vocabularyEntrySchema } from '@/lib/validators';

// GET /api/vocabulary — list all entries with optional search
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search') || '';

        const entries = await prisma.vocabularyEntry.findMany({
            where: search
                ? {
                    OR: [
                        { french: { contains: search } },
                        { english: { contains: search } },
                    ],
                }
                : undefined,
            orderBy: { createdAt: 'desc' },
        });

        // Parse acceptedVariants from JSON string
        const parsed = entries.map((e) => ({
            ...e,
            acceptedVariants: JSON.parse(e.acceptedVariants) as string[],
        }));

        return NextResponse.json(parsed);
    } catch (error) {
        console.error('GET /api/vocabulary error:', error);
        return NextResponse.json({ error: 'Failed to fetch entries' }, { status: 500 });
    }
}

// POST /api/vocabulary — create a new entry
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const validated = vocabularyEntrySchema.parse(body);

        const entry = await prisma.vocabularyEntry.create({
            data: {
                french: validated.french,
                english: validated.english,
                acceptedVariants: JSON.stringify(validated.acceptedVariants),
                notes: validated.notes ?? null,
                example: validated.example ?? null,
                tips: validated.tips ?? null,
            },
        });

        return NextResponse.json({
            ...entry,
            acceptedVariants: JSON.parse(entry.acceptedVariants),
        }, { status: 201 });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('POST /api/vocabulary error:', error);
        return NextResponse.json({ error: 'Failed to create entry' }, { status: 500 });
    }
}
