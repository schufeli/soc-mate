import { z } from 'zod';
import { findPlaceholderKeys } from '@/core/placeholders';
import { categorySchema, templateFileSchema, templateSchema } from '@/core/template';
import type { Category, Template, TemplateFile } from '@/core/template';

/**
 * A problem found in a template file. Errors reject the file or skip the item they belong to;
 * warnings keep it. `path` points into the file, e.g. `templates[2].placeholders[0].key`.
 */
export interface ParseIssue {
    severity: 'error' | 'warning';
    path: string;
    message: string;
    templateId?: string;
}

/**
 * The outcome of reading a template file: the usable part and everything worth telling the user,
 * or only the reasons the whole file was rejected.
 */
export type ParseResult =
    | { ok: true; file: TemplateFile; issues: ParseIssue[] }
    | { ok: false; issues: ParseIssue[] };

/**
 * The file without its items, checked first: a file that fails here is rejected as a whole.
 */
const fileHeaderSchema = templateFileSchema.extend({
    categories: z.array(z.unknown()).default([]),
    templates: z.array(z.unknown())
});

/**
 * Writes an issue path the way it would be written in JavaScript: `templates[2].title`.
 */
function formatPath(path: readonly PropertyKey[]): string {
    return path.reduce<string>((text, part) => typeof part === 'number' ? `${text}[${part}]` : text ? `${text}.${String(part)}` : String(part), '');
}

/**
 * Turns zod's issues into parse issues below a base path.
 */
function toIssues(error: z.ZodError, base: PropertyKey[], templateId?: string): ParseIssue[] {
    return error.issues.map(issue => ({
        severity: 'error',
        path: formatPath([...base, ...issue.path]) || '(file)',
        message: issue.message,
        ...(templateId === undefined ? {} : { templateId })
    }));
}

/**
 * The ID a raw template claims, for messages about a template that failed validation.
 */
function rawId(raw: unknown): string | undefined {
    if (typeof raw !== 'object' || raw === null || !('id' in raw)) return undefined;
    return typeof raw.id === 'string' ? raw.id : undefined;
}

/**
 * Reads the categories; invalid ones are skipped, duplicates keep the first.
 */
function parseCategories(raws: unknown[], issues: ParseIssue[]): Category[] {
    const categories: Category[] = [];
    raws.forEach((raw, index) => {
        const result = categorySchema.safeParse(raw);
        if (!result.success) {
            issues.push(...toIssues(result.error, ['categories', index]));
        } else if (categories.some(category => category.id === result.data.id)) {
            issues.push({ severity: 'warning', path: `categories[${index}].id`, message: `Duplicate category ID "${result.data.id}"; the first one is used` });
        } else {
            categories.push(result.data);
        }
    });
    return categories;
}

/**
 * Checks one valid template against the rest of the file. Returns false if it must be skipped.
 */
function checkTemplate(template: Template, index: number, seen: Set<string>, categoryIds: Set<string>, issues: ParseIssue[]): boolean {
    const at = `templates[${index}]`;
    const templateId = template.id;
    const errors: ParseIssue[] = [];

    if (seen.has(template.id)) {
        errors.push({ severity: 'error', path: `${at}.id`, message: `Duplicate template ID "${template.id}"`, templateId });
    }

    const defined = new Set<string>();
    template.placeholders.forEach((placeholder, placeholderIndex) => {
        if (defined.has(placeholder.key)) {
            errors.push({ severity: 'error', path: `${at}.placeholders[${placeholderIndex}].key`, message: `Duplicate placeholder "${placeholder.key}"`, templateId });
        }
        defined.add(placeholder.key);
    });

    const used = findPlaceholderKeys(template.body);
    for (const key of used.filter(key => !defined.has(key))) {
        errors.push({ severity: 'error', path: `${at}.body`, message: `{{${key}}} has no placeholder definition`, templateId });
    }

    issues.push(...errors);
    if (errors.length > 0) return false;

    template.placeholders.forEach((placeholder, placeholderIndex) => {
        if (!used.includes(placeholder.key)) {
            issues.push({ severity: 'warning', path: `${at}.placeholders[${placeholderIndex}]`, message: `Placeholder "${placeholder.key}" is not used in the body`, templateId });
        }
    });

    if (template.category !== undefined && !categoryIds.has(template.category)) {
        issues.push({ severity: 'warning', path: `${at}.category`, message: `Unknown category "${template.category}"; shown as Uncategorised`, templateId });
        delete template.category;
    }

    return true;
}

/**
 * Reads a template file (starter set, team URL, import) from JSON text or an already parsed value.
 * File-level problems reject the file; a bad template is skipped and reported, so one mistake
 * does not take the whole set down.
 */
export function parseTemplateFile(input: unknown): ParseResult {
    let data = input;
    if (typeof input === 'string') {
        try {
            data = JSON.parse(input);
        } catch (error) {
            return { ok: false, issues: [{ severity: 'error', path: '(file)', message: `Not valid JSON: ${(error as Error).message}` }] };
        }
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        return { ok: false, issues: [{ severity: 'error', path: '(file)', message: 'Not a template file: expected a JSON object' }] };
    }
    if (!('schemaVersion' in data)) {
        return { ok: false, issues: [{ severity: 'error', path: 'schemaVersion', message: 'Missing schemaVersion' }] };
    }
    if (data.schemaVersion !== 1) {
        return { ok: false, issues: [{ severity: 'error', path: 'schemaVersion', message: `Unsupported schemaVersion ${JSON.stringify(data.schemaVersion)}; this version of SOC-MATE reads version 1` }] };
    }

    const header = fileHeaderSchema.safeParse(data);
    if (!header.success) return { ok: false, issues: toIssues(header.error, []) };

    const issues: ParseIssue[] = [];
    const categories = parseCategories(header.data.categories, issues);
    const categoryIds = new Set(categories.map(category => category.id));
    const seen = new Set<string>();
    const templates: Template[] = [];

    header.data.templates.forEach((raw, index) => {
        const result = templateSchema.safeParse(raw);
        if (!result.success) {
            issues.push(...toIssues(result.error, ['templates', index], rawId(raw)));
        } else if (checkTemplate(result.data, index, seen, categoryIds, issues)) {
            templates.push(result.data);
            seen.add(result.data.id);
        }
    });

    return { ok: true, file: { ...header.data, categories, templates }, issues };
}
