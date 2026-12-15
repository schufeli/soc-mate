import { describe, expect, it } from 'vitest';
import { stableJson, templateFingerprint } from '@/core/fingerprint';
import { templateSchema } from '@/core/template';

const template = templateSchema.parse({ id: 'one', title: 'One', body: 'Hash {{hash}}', placeholders: [{ key: 'hash' }] });

describe('stableJson', () => {
    it('ignores the key order', () => {
        expect(stableJson({ b: 1, a: { d: 2, c: 3 } })).toBe(stableJson({ a: { c: 3, d: 2 }, b: 1 }));
    });
});

describe('templateFingerprint', () => {
    it('is the same for the same content in any key order', () => {
        const reordered = Object.fromEntries(Object.entries(template).reverse()) as typeof template;
        expect(templateFingerprint(reordered)).toBe(templateFingerprint(template));
        expect(templateFingerprint(template)).toMatch(/^[0-9a-f]{8}$/);
    });

    it('changes when the content changes', () => {
        expect(templateFingerprint({ ...template, body: 'Hash: {{hash}}' })).not.toBe(templateFingerprint(template));
    });
});
