import { describe, expect, it } from 'vitest';
import { MAX_TEMPLATE_FILE_BYTES, parseSourceCache, readTemplateResponse, validateTemplateUrl } from '@/core/source';

const file = JSON.stringify({
    schemaVersion: 1,
    name: 'Team',
    updated: '2026-12-15',
    templates: [{ id: 'one', title: 'One', body: 'Text' }, { id: 'one', title: 'Again', body: 'Text' }]
});

describe('validateTemplateUrl', () => {
    it('accepts a full https URL', () => {
        expect(validateTemplateUrl(' https://example.com/team.json ')).toEqual({ ok: true, url: 'https://example.com/team.json' });
    });

    it('rejects empty values, junk, other schemes and credentials', () => {
        expect(validateTemplateUrl('')).toMatchObject({ ok: false });
        expect(validateTemplateUrl('team.json')).toEqual({ ok: false, error: 'Not a valid URL' });
        expect(validateTemplateUrl('http://example.com/team.json')).toEqual({ ok: false, error: 'The URL must start with https://' });
        expect(validateTemplateUrl('https://user:secret@example.com/team.json')).toMatchObject({ ok: false });
    });
});

describe('readTemplateResponse', () => {
    it('reads a valid file and keeps its issues', () => {
        const result = readTemplateResponse(file, file.length);
        expect(result.ok && result.file.templates.map(template => template.id)).toEqual(['one']);
        expect(result.issues).toHaveLength(1);
    });

    it('rejects files that are too large, not JSON or not a template file', () => {
        expect(readTemplateResponse(file, MAX_TEMPLATE_FILE_BYTES + 1).issues[0].message).toBe('The file is larger than 5 MB');
        expect(readTemplateResponse('<html>', 6).ok).toBe(false);
        expect(readTemplateResponse('{"name":"x"}', 12).ok).toBe(false);
    });
});

describe('parseSourceCache', () => {
    it('reads a stored copy and checks its file again', () => {
        const cache = parseSourceCache({ url: 'https://example.com/team.json', fetchedAt: '2026-12-15T10:00:00.000Z', text: file });
        expect(cache?.file.name).toBe('Team');
        expect(cache?.issues).toHaveLength(1);
    });

    it('drops broken copies', () => {
        expect(parseSourceCache(undefined)).toBeNull();
        expect(parseSourceCache({ url: 'x', fetchedAt: 'yesterday', text: file })).toBeNull();
        expect(parseSourceCache({ url: 'x', fetchedAt: '2026-12-15T10:00:00.000Z', text: '{' })).toBeNull();
    });
});
