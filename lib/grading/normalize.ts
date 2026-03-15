/**
 * Text normalization utilities for answer comparison.
 */

/** Normalize text for comparison: lowercase, trim, collapse spaces, normalize punctuation */
export function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .trim()
        // Normalize various apostrophe/quote characters
        .replace(/[\u2018\u2019\u201A\u201B\u0060\u00B4]/g, "'")
        .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"')
        // Normalize ellipsis
        .replace(/\u2026/g, '...')
        // Normalize dashes
        .replace(/[\u2013\u2014]/g, '-')
        // Collapse multiple spaces
        .replace(/\s+/g, ' ')
        // Remove leading/trailing punctuation (keep internal)
        .replace(/^[^\w\s]+|[^\w\s]+$/g, '')
        .trim();
}

/** Remove all non-alphanumeric characters for deep comparison */
export function stripToAlpha(text: string): string {
    return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Check if two strings are essentially the same after normalization */
export function isExactMatch(a: string, b: string): boolean {
    return normalizeText(a) === normalizeText(b);
}

/** Check if difference is just punctuation or whitespace */
export function isPunctuationDifference(a: string, b: string): boolean {
    return stripToAlpha(a) === stripToAlpha(b);
}
