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
 * Joins a base path and a field: `templates[2]` + `title` gives `templates[2].title`; without a base, just `title`.
 */
function joinPath(base: string, field: string): string {
    return base ? `${base}.${field}` : field;
}

/**
 * Checks one valid template against the rest of the file (or the app). `at` is its path, empty for
 * a single template. Returns false if it must be skipped.
 */
function checkTemplate(template: Template, at: string, seen: ReadonlySet<string>, categoryIds: ReadonlySet<string>, issues: ParseIssue[]): boolean {
    const templateId = template.id;
    const errors: ParseIssue[] = [];

    if (seen.has(template.id)) {
        errors.push({ severity: 'error', path: joinPath(at, 'id'), message: `Duplicate template ID "${template.id}"`, templateId });
    }

    const defined = new Set<string>();
    template.placeholders.forEach((placeholder, placeholderIndex) => {
        if (defined.has(placeholder.key)) {
            errors.push({ severity: 'error', path: joinPath(at, `placeholders[${placeholderIndex}].key`), message: `Duplicate placeholder "${placeholder.key}"`, templateId });
        }
        defined.add(placeholder.key);
    });

    const used = findPlaceholderKeys(template.body);
    for (const key of used.filter(key => !defined.has(key))) {
        errors.push({ severity: 'error', path: joinPath(at, 'body'), message: `{{${key}}} has no placeholder definition`, templateId });
    }

    issues.push(...errors);
    if (errors.length > 0) return false;

    template.placeholders.forEach((placeholder, placeholderIndex) => {
        if (!used.includes(placeholder.key)) {
            issues.push({ severity: 'warning', path: joinPath(at, `placeholders[${placeholderIndex}]`), message: `Placeholder "${placeholder.key}" is not used in the body`, templateId });
        }
    });

    if (template.category !== undefined && !categoryIds.has(template.category)) {
        issues.push({ severity: 'warning', path: joinPath(at, 'category'), message: `Unknown category "${template.category}"; shown as Uncategorised`, templateId });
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
        } else if (checkTemplate(result.data, `templates[${index}]`, seen, categoryIds, issues)) {
            templates.push(result.data);
            seen.add(result.data.id);
        }
    });

    return { ok: true, file: { ...header.data, categories, templates }, issues };
}

/**
 * The outcome of checking one template from the editor: the template, if it has no errors,
 * and all issues with paths inside the template (`title`, `placeholders[0].options`).
 */
export interface TemplateValidation {
    template?: Template;
    issues: ParseIssue[];
}

/**
 * Checks one template with the same rules as a template file, plus IDs already used by other templates.
 */
export function validateTemplate(input: unknown, takenIds: ReadonlySet<string>, categoryIds: ReadonlySet<string>): TemplateValidation {
    const result = templateSchema.safeParse(input);
    if (!result.success) return { issues: toIssues(result.error, [], rawId(input)) };

    const issues: ParseIssue[] = [];
    if (takenIds.has(result.data.id)) {
        issues.push({ severity: 'error', path: 'id', message: 'Another template already uses this ID', templateId: result.data.id });
    }
    const isValid = checkTemplate(result.data, '', new Set(), categoryIds, issues) && issues.every(issue => issue.severity !== 'error');
    return isValid ? { template: result.data, issues } : { issues };
}

/**
 * A stored personal template and, for a customised copy, the fingerprint of the version it was based on.
 */
export interface PersonalTemplate {
    template: Template;
    basedOn?: string;
}

/**
 * Reads the stored personal templates, dropping any that cannot be read at all.
 * `basedOn` is taken off before the template is checked with the file rules.
 */
export function parsePersonalTemplates(values: unknown[]): PersonalTemplate[] {
    return values.flatMap(value => {
        if (typeof value !== 'object' || value === null) return [];
        const { basedOn, ...rest } = value as Record<string, unknown>;
        const result = templateSchema.safeParse(rest);
        if (!result.success) return [];
        return [typeof basedOn === 'string' && basedOn ? { template: result.data, basedOn } : { template: result.data }];
    });
}

/**
 * Reads the stored personal categories, dropping any that cannot be read at all.
 */
export function parsePersonalCategories(values: unknown[]): Category[] {
    return values.flatMap(value => {
        const result = categorySchema.safeParse(value);
        return result.success ? [result.data] : [];
    });
}
