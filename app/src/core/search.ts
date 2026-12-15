import Fuse from 'fuse.js';
import type { Template } from '@/core/template';

/**
 * Searches templates by title, tags and text, tolerant of typos.
 */
export interface TemplateSearch {
    search: (query: string) => Template[];
}

/**
 * Builds the search over a set of templates. Rebuild it when the templates change.
 * Title matches rank above tags, tags above the body; an empty query returns all templates
 * in their original order, so the caller's own sorting (favourites, recently used) stays.
 */
export function createTemplateSearch(templates: Template[]): TemplateSearch {
    const fuse = new Fuse(templates, {
        keys: [
            { name: 'title', weight: 3 },
            { name: 'tags', weight: 2 },
            { name: 'body', weight: 1 }
        ],
        threshold: 0.35,
        ignoreLocation: true,
        ignoreDiacritics: true
    });

    return {
        search: (query: string) => {
            const trimmed = query.trim();
            if (trimmed === '') return [...templates];
            return fuse.search(trimmed).map(result => result.item);
        }
    };
}
