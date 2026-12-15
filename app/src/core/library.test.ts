import { describe, expect, it } from 'vitest';
import { buildLibrary } from '@/core/library';
import { createTemplateSearch } from '@/core/search';
import { templateSchema } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

const templates = ['Delta', 'alpha', 'Charlie', 'Bravo', 'Echo', 'Foxtrot', 'Golf', 'Hotel'].map((title, index) => templateSchema.parse({
    id: title.toLowerCase(),
    title,
    category: index % 2 === 0 ? 'even' : undefined,
    body: `${title} text`
}));

const search = createTemplateSearch(templates);

/**
 * A usage record used at the given minute of the day.
 */
function used(templateId: string, minute: number, favourite = false): TemplateUsage {
    return { templateId, favourite, lastUsed: `2026-12-15T10:${String(minute).padStart(2, '0')}:00.000Z`, useCount: 1 };
}

/**
 * Section IDs with their template IDs, for compact assertions.
 */
function shape(sections: ReturnType<typeof buildLibrary>): Record<string, string[]> {
    return Object.fromEntries(sections.map(section => [section.id, section.templates.map(template => template.id)]));
}

describe('buildLibrary', () => {
    it('lists all templates by title when nothing has been used', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: null })))
            .toEqual({ all: ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'] });
    });

    it('puts favourites first, then the five most recent non-favourites', () => {
        const usage = [
            { templateId: 'hotel', favourite: true, useCount: 0 },
            used('echo', 1, true),
            used('alpha', 1), used('bravo', 2), used('charlie', 3), used('delta', 4), used('foxtrot', 5), used('golf', 6)
        ];
        const sections = shape(buildLibrary(search, usage, { query: '', category: null }));
        expect(sections.favourites).toEqual(['echo', 'hotel']);
        expect(sections.recent).toEqual(['golf', 'foxtrot', 'delta', 'charlie', 'bravo']);
        expect(sections.all).toHaveLength(8);
    });

    it('returns one ranked result list for a query', () => {
        expect(shape(buildLibrary(search, [used('alpha', 1, true)], { query: 'charlie', category: null })))
            .toEqual({ results: ['charlie'] });
        expect(buildLibrary(search, [], { query: 'zzzzzz', category: null })).toEqual([]);
    });

    it('filters by category, with an empty string for Uncategorised', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: 'even' })).all).toEqual(['charlie', 'delta', 'echo', 'golf']);
        expect(shape(buildLibrary(search, [], { query: '', category: '' })).all).toEqual(['alpha', 'bravo', 'foxtrot', 'hotel']);
    });
});
