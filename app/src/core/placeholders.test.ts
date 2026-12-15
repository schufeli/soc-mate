import { describe, expect, it } from 'vitest';
import { findPlaceholderKeys, hasPlaceholders, initialValues, renderTemplate, resolveTokens, segmentsToText, syncPlaceholders, validateValues } from '@/core/placeholders';
import { templateSchema } from '@/core/template';
import type { FillContext } from '@/core/placeholders';

/**
 * 2026-12-15 14:32 UTC, written as `2026-12-15` / `14:32 UTC`.
 */
const ctx: FillContext = {
    clipboard: 'https://evil.example.com',
    now: new Date('2026-12-15T14:32:00Z'),
    dateTime: { timeZone: 'UTC', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm', showZone: true },
    defang: false
};

const template = templateSchema.parse({
    id: 'vt',
    title: 'VT verdict',
    body: 'SHA256 {{hash}}: {{detections}}/{{total}} flagged it {{verdict}} ({{date}} {{time}}). {{not_defined}} {{ hash }}',
    placeholders: [
        { key: 'hash', required: true, default: '{{clipboard}}' },
        { key: 'detections', type: 'number', required: true },
        { key: 'total', type: 'number', default: '70' },
        { key: 'verdict', type: 'select', options: ['malicious', 'clean'] }
    ]
});

describe('findPlaceholderKeys', () => {
    it('lists keys in order of first use, without reserved tokens or malformed tokens', () => {
        expect(findPlaceholderKeys('{{b}} {{a}} {{b}} {{date}} {{ c }} {c} {{1x}}')).toEqual(['b', 'a']);
    });
});

describe('resolveTokens and initialValues', () => {
    it('replaces reserved tokens and leaves other tokens alone', () => {
        expect(resolveTokens('{{date}} {{time}} {{clipboard}} {{hash}}', ctx)).toBe('2026-12-15 14:32 UTC https://evil.example.com {{hash}}');
    });

    it('leaves {{clipboard}} empty when the clipboard could not be read', () => {
        expect(resolveTokens('[{{clipboard}}]', { ...ctx, clipboard: undefined })).toBe('[]');
    });

    it('resolves defaults and leaves fields without one empty', () => {
        expect(initialValues(template, ctx)).toEqual({ hash: 'https://evil.example.com', detections: '', total: '70', verdict: '' });
    });
});

describe('validateValues', () => {
    it('reports missing required values, non-numbers and unknown options', () => {
        expect(validateValues(template, { hash: ' ', detections: 'ten', verdict: 'maybe' }))
            .toEqual({ hash: 'Required', detections: 'Must be a number', verdict: 'Must be one of the options' });
    });

    it('accepts complete values and empty optional ones', () => {
        expect(validateValues(template, { hash: 'abc', detections: '12', total: '', verdict: '' })).toEqual({});
    });
});

describe('renderTemplate', () => {
    const values = { hash: 'evil.com', detections: '12', total: '70', verdict: '' };

    it('fills values and tokens, and keeps undefined or malformed tokens as text', () => {
        expect(segmentsToText(renderTemplate(template, values, ctx)))
            .toBe('SHA256 evil.com: 12/70 flagged it  (2026-12-15 14:32 UTC). {{not_defined}} {{ hash }}');
    });

    it('marks values and empty values as segments', () => {
        const segments = renderTemplate(template, values, ctx);
        expect(segments[0]).toEqual({ kind: 'text', text: 'SHA256 ' });
        expect(segments[1]).toEqual({ kind: 'value', key: 'hash', text: 'evil.com', missing: false });
        expect(segments.find(segment => segment.kind === 'value' && segment.key === 'verdict')).toMatchObject({ missing: true });
    });

    it('defangs only the inserted values, never the template prose', () => {
        const prose = templateSchema.parse({ id: 'p', title: 'P', body: 'See example.com and {{ioc}}', placeholders: [{ key: 'ioc' }] });
        expect(segmentsToText(renderTemplate(prose, { ioc: 'http://evil.com' }, { ...ctx, defang: true })))
            .toBe('See example.com and hxxp://evil[.]com');
    });

    it('returns the body as one segment when there is nothing to fill', () => {
        const plain = templateSchema.parse({ id: 'p', title: 'P', body: 'Closed.' });
        expect(renderTemplate(plain, {}, ctx)).toEqual([{ kind: 'text', text: 'Closed.' }]);
        expect(hasPlaceholders(plain)).toBe(false);
        expect(hasPlaceholders(template)).toBe(true);
    });
});

describe('syncPlaceholders', () => {
    it('follows the body order and adds new keys as text placeholders', () => {
        const result = syncPlaceholders('{{b}} {{a}} {{date}}', [{ key: 'a', type: 'number', required: true }]);
        expect(result).toEqual([
            { key: 'b', type: 'text', required: false },
            { key: 'a', type: 'number', required: true }
        ]);
    });

    it('keeps configured placeholders that are no longer used, and drops unconfigured ones', () => {
        const result = syncPlaceholders('none', [
            { key: 'kept', type: 'text', required: false, label: 'Kept' },
            { key: 'hashe', type: 'text', required: false }
        ]);
        expect(result.map(placeholder => placeholder.key)).toEqual(['kept']);
    });
});
