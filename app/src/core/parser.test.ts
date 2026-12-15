/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePersonalCategories, parsePersonalTemplates, parseTemplateFile, validateTemplate } from '@/core/parser';

/**
 * A minimal valid file; tests override parts of it.
 */
function file(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        schemaVersion: 1,
        name: 'Test set',
        updated: '2026-12-15',
        categories: [{ id: 'malware', label: 'Malware' }],
        templates: [{ id: 'a', title: 'A', category: 'malware', body: 'Hash {{hash}}', placeholders: [{ key: 'hash' }] }],
        ...overrides
    };
}

describe('parseTemplateFile: whole file', () => {
    it('reads a valid file from JSON text and from a parsed value', () => {
        for (const input of [JSON.stringify(file()), file()]) {
            const result = parseTemplateFile(input);
            expect(result.ok).toBe(true);
            if (!result.ok) return;
            expect(result.issues).toEqual([]);
            expect(result.file.templates[0]).toMatchObject({ id: 'a', defang: 'inherit', tags: [] });
        }
    });

    it('rejects text that is not JSON', () => {
        const result = parseTemplateFile('{ "schemaVersion": 1,');
        expect(result.ok).toBe(false);
        expect(result.issues[0].message).toMatch(/^Not valid JSON/);
    });

    it('rejects values that are not an object', () => {
        for (const input of [null, [], 'null', '[]', 42]) {
            expect(parseTemplateFile(input).ok).toBe(false);
        }
    });

    it('rejects a missing or unsupported schemaVersion', () => {
        const withoutVersion = file();
        delete withoutVersion.schemaVersion;
        expect(parseTemplateFile(withoutVersion).issues[0].message).toBe('Missing schemaVersion');
        expect(parseTemplateFile(file({ schemaVersion: 2 })).issues[0].message).toMatch(/Unsupported schemaVersion 2/);
    });

    it('rejects a wrong top-level shape', () => {
        expect(parseTemplateFile(file({ templates: 'none' })).ok).toBe(false);
        expect(parseTemplateFile(file({ updated: '15.12.2026' })).ok).toBe(false);
        expect(parseTemplateFile(file({ settings: { defang: true } })).ok).toBe(false);
    });

    it('accepts a $schema reference for editors', () => {
        expect(parseTemplateFile(file({ $schema: './template-file.schema.json' })).ok).toBe(true);
    });
});

describe('parseTemplateFile: templates', () => {
    it('skips an invalid template and keeps the others, with the path and ID in the issue', () => {
        const result = parseTemplateFile(file({
            templates: [
                { id: 'bad', title: '', body: 'x' },
                { id: 'good', title: 'Good', body: 'x' }
            ]
        }));
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.file.templates.map(template => template.id)).toEqual(['good']);
        expect(result.issues).toEqual([expect.objectContaining({ severity: 'error', path: 'templates[0].title', templateId: 'bad' })]);
    });

    it('reports nested paths', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: 'A', body: '{{v}}', placeholders: [{ key: 'v', type: 'select' }] }]
        }));
        expect(result.issues[0].path).toBe('templates[0].placeholders[0].options');
    });

    it('skips a duplicate template ID and keeps the first', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: 'First', body: 'x' }, { id: 'a', title: 'Second', body: 'y' }]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates.map(template => template.title)).toEqual(['First']);
        expect(result.issues[0]).toMatchObject({ severity: 'error', path: 'templates[1].id', message: 'Duplicate template ID "a"' });
    });

    it('does not let a skipped template block a later one with the same ID', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: '', body: 'x' }, { id: 'a', title: 'Valid', body: 'y' }]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates.map(template => template.title)).toEqual(['Valid']);
    });

    it('skips a template with duplicate placeholder keys', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: 'A', body: '{{v}}', placeholders: [{ key: 'v' }, { key: 'v' }] }]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates).toEqual([]);
        expect(result.issues[0].message).toBe('Duplicate placeholder "v"');
    });

    it('skips a template that uses an undefined placeholder, but allows reserved tokens', () => {
        const result = parseTemplateFile(file({
            templates: [
                { id: 'a', title: 'A', body: '{{missing}} on {{date}}' },
                { id: 'b', title: 'B', body: '{{clipboard}} at {{date}} {{time}}' }
            ]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates.map(template => template.id)).toEqual(['b']);
        expect(result.issues).toEqual([expect.objectContaining({ path: 'templates[0].body', message: '{{missing}} has no placeholder definition' })]);
    });

    it('warns about an unused placeholder and keeps the template', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: 'A', body: 'x', placeholders: [{ key: 'unused' }] }]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates).toHaveLength(1);
        expect(result.issues[0]).toMatchObject({ severity: 'warning', path: 'templates[0].placeholders[0]' });
    });
});

describe('parseTemplateFile: categories', () => {
    it('makes a template with an unknown category Uncategorised, with a warning', () => {
        const result = parseTemplateFile(file({
            templates: [{ id: 'a', title: 'A', category: 'nope', body: 'x' }]
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.templates[0].category).toBeUndefined();
        expect(result.issues[0]).toMatchObject({ severity: 'warning', path: 'templates[0].category' });
    });

    it('keeps the first of duplicate categories and skips invalid ones', () => {
        const result = parseTemplateFile(file({
            categories: [{ id: 'a', label: 'First' }, { id: 'a', label: 'Second' }, { id: 'B C', label: 'Bad' }],
            templates: []
        }));
        if (!result.ok) throw new Error('expected ok');
        expect(result.file.categories).toEqual([{ id: 'a', label: 'First' }]);
        expect(result.issues.map(issue => issue.severity)).toEqual(['warning', 'error']);
    });
});

describe('public/default-templates.json', () => {
    it('parses with no issues', () => {
        const text = readFileSync(new URL('../../public/default-templates.json', import.meta.url), 'utf8');
        const result = parseTemplateFile(text);
        expect(result.issues).toEqual([]);
        expect(result.ok && result.file.templates.length).toBeGreaterThan(0);
    });
});

describe('validateTemplate', () => {
    const template = { id: 'a', title: 'A', body: 'Hash {{hash}}', placeholders: [{ key: 'hash' }] };

    it('returns the template with defaults when it is valid', () => {
        const result = validateTemplate(template, new Set(['b']), new Set());
        expect(result.issues).toEqual([]);
        expect(result.template).toMatchObject({ id: 'a', defang: 'inherit', tags: [] });
    });

    it('rejects an ID used by another template', () => {
        const result = validateTemplate(template, new Set(['a']), new Set());
        expect(result.template).toBeUndefined();
        expect(result.issues).toEqual([expect.objectContaining({ severity: 'error', path: 'id' })]);
    });

    it('reports schema errors with paths inside the template', () => {
        const result = validateTemplate({ ...template, title: ' ' }, new Set(), new Set());
        expect(result.template).toBeUndefined();
        expect(result.issues).toEqual([expect.objectContaining({ path: 'title', message: 'Required' })]);
    });

    it('rejects undefined placeholders and keeps warnings for unused ones', () => {
        expect(validateTemplate({ ...template, body: '{{other}}' }, new Set(), new Set()).issues)
            .toContainEqual(expect.objectContaining({ severity: 'error', path: 'body' }));
        const result = validateTemplate({ ...template, body: 'No placeholders' }, new Set(), new Set());
        expect(result.template).toBeDefined();
        expect(result.issues).toEqual([expect.objectContaining({ severity: 'warning', path: 'placeholders[0]' })]);
    });
});

describe('parsePersonalTemplates', () => {
    it('reads stored templates and drops unreadable ones', () => {
        const templates = parsePersonalTemplates([{ id: 'a', title: 'A', body: 'x' }, { id: 'B', title: 'Bad', body: 'x' }, null]);
        expect(templates.map(item => item.template.id)).toEqual(['a']);
    });

    it('reads the fingerprint of a customised copy', () => {
        const [item] = parsePersonalTemplates([{ id: 'a', title: 'A', body: 'x', basedOn: '1a2b3c4d' }]);
        expect(item.basedOn).toBe('1a2b3c4d');
        expect(item.template).not.toHaveProperty('basedOn');
    });
});

describe('parsePersonalCategories', () => {
    it('reads stored categories and drops unreadable ones', () => {
        const categories = parsePersonalCategories([{ id: 'net', label: 'Network' }, { id: 'Bad ID', label: 'Bad' }, { id: 'x' }]);
        expect(categories).toEqual([{ id: 'net', label: 'Network' }]);
    });
});
