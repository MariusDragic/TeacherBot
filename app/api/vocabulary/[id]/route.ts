import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { vocabularyUpdateSchema } from '@/lib/validators';

// PUT /api/vocabulary/[id] — update entry
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const entryId = parseInt(id, 10);
        if (isNaN(entryId)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        const body = await request.json();
        const validated = vocabularyUpdateSchema.parse(body);

        const data: Record<string, unknown> = {};
        if (validated.french !== undefined) data.french = validated.french;
        if (validated.english !== undefined) data.english = validated.english;
        if (validated.acceptedVariants !== undefined) {
            data.acceptedVariants = JSON.stringify(validated.acceptedVariants);
        }
        if (validated.notes !== undefined) data.notes = validated.notes ?? null;
        if (validated.example !== undefined) data.example = validated.example ?? null;
        if (validated.tips !== undefined) data.tips = validated.tips ?? null;

        const entry = await prisma.vocabularyEntry.update({
            where: { id: entryId },
            data,
        });

        return NextResponse.json({
            ...entry,
            acceptedVariants: JSON.parse(entry.acceptedVariants),
        });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('PUT /api/vocabulary/[id] error:', error);
        return NextResponse.json({ error: 'Failed to update entry' }, { status: 500 });
    }
}

// DELETE /api/vocabulary/[id] — delete entry
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const entryId = parseInt(id, 10);
        if (isNaN(entryId)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        await prisma.vocabularyEntry.delete({
            where: { id: entryId },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('DELETE /api/vocabulary/[id] error:', error);
        return NextResponse.json({ error: 'Failed to delete entry' }, { status: 500 });
    }
}
