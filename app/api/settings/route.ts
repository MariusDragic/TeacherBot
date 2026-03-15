import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { settingsUpdateSchema } from '@/lib/validators';

// GET /api/settings — get current settings
export async function GET() {
    try {
        let settings = await prisma.settings.findUnique({ where: { id: 1 } });

        if (!settings) {
            settings = await prisma.settings.create({
                data: { id: 1 },
            });
        }

        return NextResponse.json(settings);
    } catch (error) {
        console.error('GET /api/settings error:', error);
        return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
    }
}

// PUT /api/settings — update settings
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const validated = settingsUpdateSchema.parse(body);

        const settings = await prisma.settings.upsert({
            where: { id: 1 },
            update: validated,
            create: { id: 1, ...validated },
        });

        return NextResponse.json(settings);
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
            return NextResponse.json({ error: 'Validation failed', details: error }, { status: 400 });
        }
        console.error('PUT /api/settings error:', error);
        return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
    }
}
