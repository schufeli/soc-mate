import { describe, expect, it } from 'vitest';
import { createCategory, sortCategories, validateCategoryLabel } from '@/core/category';

const categories = [{ id: 'malware', label: 'Malware Analysis' }, { id: 'phishing', label: 'Phishing' }];

describe('validateCategoryLabel', () => {
    it('requires a label', () => {
        expect(validateCategoryLabel('  ', categories)).toBe('Required');
    });

    it('rejects a label that exists already, case ignored, except for the category being renamed', () => {
        expect(validateCategoryLabel(' phishing ', categories)).toBe('A category with this name already exists');
        expect(validateCategoryLabel('PHISHING', categories, 'phishing')).toBeUndefined();
        expect(validateCategoryLabel('Network', categories)).toBeUndefined();
    });
});

describe('createCategory', () => {
    it('makes a unique slug ID from the label', () => {
        expect(createCategory(' Phishing ', categories)).toEqual({ id: 'phishing-2', label: 'Phishing' });
        expect(createCategory('Cloud & Identity', categories)).toEqual({ id: 'cloud-identity', label: 'Cloud & Identity' });
    });

    it('falls back to "category" when the label has no letters or digits', () => {
        expect(createCategory('???', categories).id).toBe('category');
    });
});

describe('sortCategories', () => {
    it('sorts by label without changing the input', () => {
        const input = [{ id: 'b', label: 'Beta' }, { id: 'a', label: 'alpha' }];
        expect(sortCategories(input).map(category => category.id)).toEqual(['a', 'b']);
        expect(input[0].id).toBe('b');
    });
});
