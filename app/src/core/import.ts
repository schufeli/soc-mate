import { uniqueSlug } from '@/core/slug';
import type { Category, Template, TemplateFile } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

/**
 * How a conflict is resolved: overwrite the existing template, skip the imported one,
 * or import it under a new ID.
 */
export type ImportChoice = 'replace' | 'keep-mine' | 'keep-both';

/**
 * One imported template and how it relates to the library.
 */
export interface ImportItem {
    template: Template;
    status: 'new' | 'identical' | 'conflict';
    /** Whose template has the same ID; starter templates cannot be replaced. */
    conflictWith?: 'personal' | 'starter';
    existing?: Template;
}

/**
 * What an import would do, before the analyst resolves the conflicts.
 */
export interface ImportPlan {
    items: ImportItem[];
    /** Imported categories that match none of the existing ones, to be added as personal categories. */
    categories: Category[];
}

/**
 * The library an import is compared with.
 */
export interface ExistingLibrary {
    templates: Template[];
    categories: Category[];
    personalIds: ReadonlySet<string>;
}

/**
 * What to save after the conflicts were resolved. `idMap` lists templates imported under a new ID.
 */
export interface ImportResult {
    templates: Template[];
    categories: Category[];
    idMap: Record<string, string>;
}

/**
 * JSON with sorted keys, to compare templates regardless of key order.
 */
function stableJson(value: unknown): string {
    return JSON.stringify(value, (_key, item: unknown) => item && typeof item === 'object' && !Array.isArray(item)
        ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
        : item);
}

/**
 * Compares an imported file with the library. Categories are matched by ID, then by label
 * (case ignored); unmatched ones become new categories, keeping their ID if it is free.
 * A template equal to the existing one is not a conflict.
 */
export function planImport(file: Pick<TemplateFile, 'templates' | 'categories'>, existing: ExistingLibrary): ImportPlan {
    const categoryMap = new Map<string, string>();
    const added: Category[] = [];
    const takenCategoryIds = new Set(existing.categories.map(category => category.id));

    for (const category of file.categories) {
        const label = category.label.trim().toLowerCase();
        const match = existing.categories.find(item => item.id === category.id)
            ?? [...existing.categories, ...added].find(item => item.label.trim().toLowerCase() === label);
        if (match) {
            categoryMap.set(category.id, match.id);
            continue;
        }
        const created = { id: uniqueSlug(category.id, takenCategoryIds), label: category.label };
        takenCategoryIds.add(created.id);
        added.push(created);
        categoryMap.set(category.id, created.id);
    }

    const byId = new Map(existing.templates.map(template => [template.id, template]));
    const items = file.templates.map((imported): ImportItem => {
        const template = { ...imported };
        if (template.category !== undefined) template.category = categoryMap.get(template.category);
        if (template.category === undefined) delete template.category;

        const current = byId.get(template.id);
        if (!current) return { template, status: 'new' };
        if (stableJson(current) === stableJson(template)) return { template, status: 'identical', existing: current };
        return { template, status: 'conflict', conflictWith: existing.personalIds.has(template.id) ? 'personal' : 'starter', existing: current };
    });

    return { items, categories: added };
}

/**
 * Applies the analyst's choices (Keep mine where none is given). A starter template is never
 * replaced; Replace then keeps the starter one.
 */
export function applyImport(plan: ImportPlan, choices: Record<string, ImportChoice>, existingIds: ReadonlySet<string>): ImportResult {
    const taken = new Set([...existingIds, ...plan.items.map(item => item.template.id)]);
    const templates: Template[] = [];
    const idMap: Record<string, string> = {};

    for (const item of plan.items) {
        if (item.status === 'new') {
            templates.push(item.template);
            continue;
        }
        if (item.status !== 'conflict') continue;

        const choice = choices[item.template.id] ?? 'keep-mine';
        if (choice === 'replace' && item.conflictWith === 'personal') {
            templates.push(item.template);
        } else if (choice === 'keep-both') {
            const id = uniqueSlug(item.template.id, taken);
            taken.add(id);
            idMap[item.template.id] = id;
            templates.push({ ...item.template, id });
        }
    }

    return { templates, categories: plan.categories, idMap };
}

/**
 * Merges imported usage into the current one: a favourite if either says so, the newer last use
 * and the higher count. Usage of templates imported under a new ID moves to that ID.
 * Returns only the records that changed.
 */
export function mergeUsage(current: TemplateUsage[], incoming: TemplateUsage[], idMap: Record<string, string>): TemplateUsage[] {
    const byId = new Map(current.map(entry => [entry.templateId, entry]));
    const changed = new Map<string, TemplateUsage>();

    for (const entry of incoming) {
        const templateId = idMap[entry.templateId] ?? entry.templateId;
        const base = changed.get(templateId) ?? byId.get(templateId);
        const lastUsed = [base?.lastUsed, entry.lastUsed].filter((value): value is string => !!value).sort().at(-1);
        const merged: TemplateUsage = {
            templateId,
            favourite: (base?.favourite ?? false) || entry.favourite,
            useCount: Math.max(base?.useCount ?? 0, entry.useCount),
            ...(lastUsed ? { lastUsed } : {})
        };
        if (!base || stableJson(base) !== stableJson(merged)) changed.set(templateId, merged);
    }

    return [...changed.values()];
}
