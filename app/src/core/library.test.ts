import { describe, expect, it } from 'vitest';
import { buildLibrary } from '@/core/library';
import type { TemplateSource } from '@/core/template';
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

/**
 * Every template comes from the starter set, except alpha and charlie.
 */
const starter = (id: string): TemplateSource => id === 'alpha' ? 'personal' : id === 'charlie' ? 'customised' : 'starter';

describe('buildLibrary', () => {
    it('lists all templates by title when nothing has been used', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: null, sources: [] }, starter)))
            .toEqual({ all: ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'] });
    });

    it('puts favourites first, then the five most recent non-favourites', () => {
        const usage = [
            { templateId: 'hotel', favourite: true, useCount: 0 },
            used('echo', 1, true),
            used('alpha', 1), used('bravo', 2), used('charlie', 3), used('delta', 4), used('foxtrot', 5), used('golf', 6)
        ];
        const sections = shape(buildLibrary(search, usage, { query: '', category: null, sources: [] }, starter));
        expect(sections.favourites).toEqual(['echo', 'hotel']);
        expect(sections.recent).toEqual(['golf', 'foxtrot', 'delta', 'charlie', 'bravo']);
        expect(sections.all).toHaveLength(8);
    });

    it('returns one ranked result list for a query', () => {
        expect(shape(buildLibrary(search, [used('alpha', 1, true)], { query: 'charlie', category: null, sources: [] }, starter)))
            .toEqual({ results: ['charlie'] });
        expect(buildLibrary(search, [], { query: 'zzzzzz', category: null, sources: [] }, starter)).toEqual([]);
    });

    it('filters by category, with an empty string for Uncategorised', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: 'even', sources: [] }, starter)).all).toEqual(['charlie', 'delta', 'echo', 'golf']);
        expect(shape(buildLibrary(search, [], { query: '', category: '', sources: [] }, starter)).all).toEqual(['alpha', 'bravo', 'foxtrot', 'hotel']);
    });

    it('filters by source, together with the category', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: null, sources: ['personal'] }, starter)).all).toEqual(['alpha']);
        expect(shape(buildLibrary(search, [], { query: '', category: 'even', sources: ['customised'] }, starter)).all).toEqual(['charlie']);
        expect(buildLibrary(search, [], { query: '', category: '', sources: ['customised'] }, starter)).toEqual([]);
    });

    it('filters customised copies with an updated starter/team version', () => {
        const sections = buildLibrary(search, [], { query: '', category: null, sources: ['updated'] }, starter, id => id === 'charlie');
        expect(shape(sections).all).toEqual(['charlie']);
    });

    it('shows templates that match any of several sources', () => {
        expect(shape(buildLibrary(search, [], { query: '', category: null, sources: ['personal', 'customised'] }, starter)).all)
            .toEqual(['alpha', 'charlie']);
        expect(shape(buildLibrary(search, [], { query: 'alpha', category: null, sources: ['starter', 'personal'] }, starter)))
            .toEqual({ results: ['alpha'] });
    });
});
