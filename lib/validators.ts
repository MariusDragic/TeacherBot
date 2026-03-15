import { z } from 'zod';

export const vocabularyEntrySchema = z.object({
    french: z.string().min(1, 'French text is required').trim(),
    english: z.string().min(1, 'English text is required').trim(),
    acceptedVariants: z.array(z.string().trim()).default([]),
    notes: z.string().trim().nullable().optional(),
    example: z.string().trim().nullable().optional(),
    tips: z.string().trim().nullable().optional(),
});

export const vocabularyUpdateSchema = vocabularyEntrySchema.partial();

export const bulkImportSchema = z.object({
    entries: z.array(vocabularyEntrySchema).min(1, 'At least one entry is required'),
});

export const answerSubmissionSchema = z.object({
    vocabularyEntryId: z.number().int().positive(),
    questionIndex: z.number().int().min(0),
    userAnswer: z.string(),
    promptFrench: z.string(),
    expectedEnglish: z.string(),
});

export const settingsUpdateSchema = z.object({
    sessionSize: z.number().int().min(1).max(50).optional(),
    useSemanticGrading: z.boolean().optional(),
    showAcceptedVariants: z.boolean().optional(),
    gradingStrictness: z.enum(['strict', 'balanced', 'lenient']).optional(),
    mistralModel: z.string().min(1).optional(),
});

export type VocabularyEntryInput = z.infer<typeof vocabularyEntrySchema>;
export type VocabularyUpdateInput = z.infer<typeof vocabularyUpdateSchema>;
export type BulkImportInput = z.infer<typeof bulkImportSchema>;
export type AnswerSubmissionInput = z.infer<typeof answerSubmissionSchema>;
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;
