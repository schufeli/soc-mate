import type { TemplateSearch } from '@/core/search';
import type { Template, TemplateSource } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

/**
 * How many recently used templates are listed above all templates.
 */
export const RECENT_LIMIT = 5;

/**
 * One titled group of the library list.
 */
export interface LibrarySection {
    id: 'favourites' | 'recent' | 'all' | 'results';
    label: string;
    templates: Template[];
}

/**
 * What the library list shows: a search query, a category filter (`null` for all categories,
 * `''` for Uncategorised) and a source filter (the sources to show, any of them matches; empty for all
 * sources; `'updated'` for customised copies whose starter/team version changed).
 */
export interface LibraryFilter {
    query: string;
    category: string | null;
    sources: (TemplateSource | 'updated')[];
}

/**
 * Sorts by title, using the runtime's default collation (no fixed locale).
 */
function byTitle(a: Template, b: Template): number {
    return a.title.localeCompare(b.title);
}

/**
 * Builds the library list. With a query: one list ranked by relevance. Without one:
 * Favourites, then Recently used (newest first, without favourites), then all templates.
 * Empty sections are left out.
 */
export function buildLibrary(
    search: TemplateSearch, usage: TemplateUsage[], filter: LibraryFilter,
    sourceOf: (id: string) => TemplateSource, isUpdated: (id: string) => boolean = () => false
): LibrarySection[] {
    const inCategory = (template: Template) => filter.category === null || (template.category ?? '') === filter.category;
    const inSource = (template: Template) => filter.sources.length === 0
        || filter.sources.some(source => source === 'updated' ? isUpdated(template.id) : sourceOf(template.id) === source);
    const matches = search.search(filter.query).filter(template => inCategory(template) && inSource(template));

    if (filter.query.trim() !== '') {
        return matches.length ? [{ id: 'results', label: 'Results', templates: matches }] : [];
    }

    const usageById = new Map(usage.map(entry => [entry.templateId, entry]));
    const favourites = matches.filter(template => usageById.get(template.id)?.favourite).sort(byTitle);
    const recent = matches
        .filter(template => !usageById.get(template.id)?.favourite && usageById.get(template.id)?.lastUsed)
        .sort((a, b) => usageById.get(b.id)!.lastUsed!.localeCompare(usageById.get(a.id)!.lastUsed!))
        .slice(0, RECENT_LIMIT);
    const all = [...matches].sort(byTitle);

    const sections: LibrarySection[] = [
        { id: 'favourites', label: 'Favourites', templates: favourites },
        { id: 'recent', label: 'Recently used', templates: recent },
        { id: 'all', label: 'All templates', templates: all }
    ];
    return sections.filter(section => section.templates.length > 0);
}
