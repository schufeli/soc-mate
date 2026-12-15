import { describe, expect, it } from 'vitest';
import { compareTemplates, diffLines, isSourceUpdated } from '@/core/compare';
import { templateFingerprint } from '@/core/fingerprint';
import { templateSchema } from '@/core/template';

const base = templateSchema.parse({
    id: 'one', title: 'One', category: 'malware', tags: ['a'], body: 'Hash {{hash}}\nChecked.', placeholders: [{ key: 'hash' }]
});

describe('isSourceUpdated', () => {
    const mine = { ...base, title: 'Mine' };
    const changed = { ...base, body: 'Hash: {{hash}}' };

    it('is not updated while the source still matches the fingerprint', () => {
        expect(isSourceUpdated(mine, base, templateFingerprint(base))).toBe(false);
    });

    it('is updated when the source changed since the copy was made', () => {
        expect(isSourceUpdated(mine, changed, templateFingerprint(base))).toBe(true);
    });

    it('treats a copy without fingerprint as updated only when it differs', () => {
        expect(isSourceUpdated(mine, base)).toBe(true);
        expect(isSourceUpdated(base, base)).toBe(false);
    });

    it('is not updated when my copy already equals the new version', () => {
        expect(isSourceUpdated(changed, changed, templateFingerprint(base))).toBe(false);
    });
});

describe('diffLines', () => {
    it('marks removed, added and unchanged lines', () => {
        expect(diffLines('a\nb\nc', 'a\nx\nc\nd')).toEqual([
            { type: 'same', text: 'a' },
            { type: 'removed', text: 'b' },
            { type: 'added', text: 'x' },
            { type: 'same', text: 'c' },
            { type: 'added', text: 'd' }
        ]);
    });

    it('handles identical and empty texts', () => {
        expect(diffLines('a', 'a')).toEqual([{ type: 'same', text: 'a' }]);
        expect(diffLines('', 'a')).toEqual([{ type: 'removed', text: '' }, { type: 'added', text: 'a' }]);
    });
});

describe('compareTemplates', () => {
    it('lists nothing for equal templates', () => {
        expect(compareTemplates(base, { ...base })).toEqual([]);
    });

    it('lists only the changed fields', () => {
        const theirs = templateSchema.parse({
            ...base, title: 'Two', tags: ['a', 'b'], body: 'Hash {{hash}}\nChecked by {{analyst}}.',
            placeholders: [{ key: 'hash', required: true }, { key: 'analyst' }]
        });
        const changes = compareTemplates(base, theirs);
        expect(changes.map(change => change.field)).toEqual(['title', 'tags', 'body', 'placeholders']);
        expect(changes.find(change => change.field === 'placeholders')).toEqual({ field: 'placeholders', added: ['analyst'], removed: [], changed: ['hash'] });
    });
});
