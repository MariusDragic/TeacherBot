import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { bulkImportSchema } from '@/lib/validators';

// POST /api/vocabulary/bulk-import — bulk import entries
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const validated = bulkImportSchema.parse(body);

        const results = [];
        let created = 0;
        let skipped = 0;

        for (const entry of validated.entries) {
            try {
                const result = await prisma.vocabularyEntry.create({
                    data: {
                        french: entry.french,
                        english: entry.english,
                        acceptedVariants: JSON.stringify(entry.acceptedVariants),
                        notes: entry.notes ?? null,
                        example: entry.example ?? null,
                        tips: entry.tips ?? null,
                    },
                });
                results.push({ ...result, acceptedVariants: JSON.parse(result.acceptedVariants) });
                created++;
            } catch {
                // Skip duplicates
                skipped++;
            }
        }

        return NextResponse.json({
            created,
            skipped,
            total: validated.entries.length,
            entries: results,
        }, { status: 201 });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('POST /api/vocabulary/bulk-import error:', error);
        return NextResponse.json({ error: 'Failed to import entries' }, { status: 500 });
    }
}
