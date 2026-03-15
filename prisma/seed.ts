import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const seedData = [
    {
        french: 'alimenter',
        english: 'bootstrap',
        acceptedVariants: ['feed', 'supply'],
        notes: 'In tech/startup context, means to bootstrap or get started',
    },
    {
        french: 'sous traiter',
        english: 'outsource',
        acceptedVariants: ['outsourced', 'subcontract'],
        notes: null,
    },
    {
        french: 'raffiner',
        english: 'refine',
        acceptedVariants: ['polish', 'fine-tune'],
        notes: null,
    },
    {
        french: "recourir à l'utilisation",
        english: 'to resort to the use',
        acceptedVariants: ['resort to using', 'resort to the use of'],
        notes: null,
    },
    {
        french: 'a été stimulé',
        english: 'was spurred',
        acceptedVariants: ['was stimulated', 'was driven', 'was boosted'],
        notes: null,
    },
    {
        french: 'de manière constante',
        english: 'steadily',
        acceptedVariants: ['consistently', 'continuously', 'constantly'],
        notes: 'Consistently and continuously are close but not always full score',
    },
    {
        french: 'soit… soit',
        english: 'either...or',
        acceptedVariants: ['either or', 'either... or'],
        notes: null,
    },
    {
        french: 'et tout le reste',
        english: 'and whatnot',
        acceptedVariants: ['and everything else', 'and so on', 'and all the rest'],
        notes: null,
    },
    {
        french: "conclu l'entretien",
        english: 'wrapped up the interview',
        acceptedVariants: ['concluded the interview', 'finished the interview', 'ended the interview'],
        notes: null,
    },
    {
        french: 'transcrire',
        english: 'transcribe',
        acceptedVariants: ['to transcribe'],
        notes: null,
    },
    {
        french: "il s'intègre parfaitement",
        english: 'it integrates seamlessly',
        acceptedVariants: ['it fits in seamlessly', 'it blends in seamlessly', 'it integrates perfectly'],
        notes: null,
    },
];

async function main() {
    console.log('🌱 Seeding database...');

    // Create default settings
    await prisma.settings.upsert({
        where: { id: 1 },
        update: {},
        create: {
            id: 1,
            sessionSize: 15,
            useSemanticGrading: true,
            showAcceptedVariants: true,
            gradingStrictness: 'balanced',
            mistralModel: 'mistral-small-latest',
        },
    });
    console.log('✅ Settings created');

    // Seed vocabulary entries
    for (const item of seedData) {
        await prisma.vocabularyEntry.upsert({
            where: {
                french_english: {
                    french: item.french,
                    english: item.english,
                },
            },
            update: {
                acceptedVariants: JSON.stringify(item.acceptedVariants),
                notes: item.notes,
            },
            create: {
                french: item.french,
                english: item.english,
                acceptedVariants: JSON.stringify(item.acceptedVariants),
                notes: item.notes,
            },
        });
        console.log(`  ✅ ${item.french} -> ${item.english}`);
    }

    console.log(`\n🎉 Seeded ${seedData.length} vocabulary entries`);
}

main()
    .catch((e) => {
        console.error('❌ Seed error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
