import { describe, expect, it } from 'vitest';
import { isNumeric, isReservedTokenValue, placeholderSchema, templateFileJsonSchema, templateSchema } from '@/core/template';

describe('placeholderSchema', () => {
    it('fills in the defaults', () => {
        expect(placeholderSchema.parse({ key: 'hash' })).toEqual({ key: 'hash', type: 'text', required: false });
    });

    it('rejects keys that are not identifiers or are reserved', () => {
        for (const key of ['1hash', 'my-hash', 'my hash', '', 'clipboard', 'date', 'time']) {
            expect(placeholderSchema.safeParse({ key }).success, key).toBe(false);
        }
    });

    it('requires unique options for select, and only for select', () => {
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select' }).success).toBe(false);
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select', options: [] }).success).toBe(false);
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select', options: ['a', 'a'] }).success).toBe(false);
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select', options: ['a', 'b'] }).success).toBe(true);
        expect(placeholderSchema.safeParse({ key: 'v', type: 'text', options: ['a'] }).success).toBe(false);
    });

    it('requires a select default to be one of the options', () => {
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select', options: ['a'], default: 'b' }).success).toBe(false);
        expect(placeholderSchema.safeParse({ key: 'v', type: 'select', options: ['a'], default: 'a' }).success).toBe(true);
    });

    it('requires a number default to be numeric or a reserved token', () => {
        expect(placeholderSchema.safeParse({ key: 'n', type: 'number', default: 'many' }).success).toBe(false);
        expect(placeholderSchema.safeParse({ key: 'n', type: 'number', default: '70' }).success).toBe(true);
        expect(placeholderSchema.safeParse({ key: 'n', type: 'number', default: '{{clipboard}}' }).success).toBe(true);
    });

    it('rejects unknown fields, so typos are caught', () => {
        expect(placeholderSchema.safeParse({ key: 'v', requried: true }).success).toBe(false);
    });
});

describe('templateSchema', () => {
    it('fills in the defaults', () => {
        expect(templateSchema.parse({ id: 'a', title: 'A', body: 'Text' }))
            .toEqual({ id: 'a', title: 'A', body: 'Text', tags: [], defang: 'inherit', placeholders: [] });
    });

    it('requires slug IDs and a non-empty title and body', () => {
        expect(templateSchema.safeParse({ id: 'Not A Slug', title: 'A', body: 'Text' }).success).toBe(false);
        expect(templateSchema.safeParse({ id: 'a', title: ' ', body: 'Text' }).success).toBe(false);
        expect(templateSchema.safeParse({ id: 'a', title: 'A', body: '' }).success).toBe(false);
    });
});

describe('helpers', () => {
    it('recognises numbers as typed into a form', () => {
        expect(['70', '-3', '0.5', ' 12 '].every(isNumeric)).toBe(true);
        expect(['', '1e3', '1,5', 'abc', '.5'].some(isNumeric)).toBe(false);
    });

    it('recognises a value that is exactly one reserved token', () => {
        expect(isReservedTokenValue('{{clipboard}}')).toBe(true);
        expect(isReservedTokenValue('{{clipboard}} ')).toBe(false);
        expect(isReservedTokenValue('{{hash}}')).toBe(false);
    });
});

describe('templateFileJsonSchema', () => {
    it('matches the published schema (run `yarn test -u` after changing the zod schema)', async () => {
        await expect(`${JSON.stringify(templateFileJsonSchema(), null, 2)}\n`)
            .toMatchFileSnapshot('../../public/template-file.schema.json');
    });
});
