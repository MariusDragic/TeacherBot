import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { bulkImportSchema } from '@/lib/validators';

// POST /api/vocabulary/import-json — import library from JSON
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        // Expect an array of entries
        const entries = Array.isArray(body) ? body : body.entries;
        const validated = bulkImportSchema.parse({ entries });

        let created = 0;
        let skipped = 0;

        for (const entry of validated.entries) {
            try {
                await prisma.vocabularyEntry.create({
                    data: {
                        french: entry.french,
                        english: entry.english,
                        acceptedVariants: JSON.stringify(entry.acceptedVariants),
                        notes: entry.notes ?? null,
                        example: entry.example ?? null,
                        tips: entry.tips ?? null,
                    },
                });
                created++;
            } catch {
                skipped++;
            }
        }

        return NextResponse.json({ created, skipped, total: validated.entries.length }, { status: 201 });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('POST /api/vocabulary/import-json error:', error);
        return NextResponse.json({ error: 'Failed to import' }, { status: 500 });
    }
}
