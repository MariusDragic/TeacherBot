import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

// GET /api/vocabulary/export — export library as JSON
export async function GET() {
    try {
        const entries = await prisma.vocabularyEntry.findMany({
            orderBy: { createdAt: 'asc' },
        });

        const parsed = entries.map((e) => ({
            french: e.french,
            english: e.english,
            acceptedVariants: JSON.parse(e.acceptedVariants) as string[],
            notes: e.notes,
            example: e.example,
            tips: e.tips,
        }));

        return NextResponse.json(parsed);
    } catch (error) {
        console.error('GET /api/vocabulary/export error:', error);
        return NextResponse.json({ error: 'Failed to export' }, { status: 500 });
    }
}
