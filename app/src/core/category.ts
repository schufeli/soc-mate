import { toSlug, uniqueSlug } from '@/core/slug';
import type { Category } from '@/core/template';

/**
 * Checks a category label: it must not be empty or match another category's label (case ignored).
 * `exceptId` is the category being renamed. Returns the problem, or nothing if the label is fine.
 */
export function validateCategoryLabel(label: string, categories: Category[], exceptId?: string): string | undefined {
    const trimmed = label.trim();
    if (trimmed === '') return 'Required';
    const lower = trimmed.toLowerCase();
    if (categories.some(category => category.id !== exceptId && category.label.trim().toLowerCase() === lower)) {
        return 'A category with this name already exists';
    }
    return undefined;
}

/**
 * A new category with its ID made from the label, unique among the existing ones.
 * The ID never changes afterwards; renaming changes only the label.
 */
export function createCategory(label: string, categories: Category[]): Category {
    const trimmed = label.trim();
    const taken = new Set(categories.map(category => category.id));
    return { id: uniqueSlug(toSlug(trimmed) || 'category', taken), label: trimmed };
}

/**
 * Categories sorted by label, using the runtime's default collation (no fixed locale).
 */
export function sortCategories(categories: Category[]): Category[] {
    return [...categories].sort((a, b) => a.label.localeCompare(b.label));
}
