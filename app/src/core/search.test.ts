import { describe, expect, it } from 'vitest';
import { createTemplateSearch } from '@/core/search';
import { templateSchema } from '@/core/template';

const templates = [
    { id: 'vt', title: 'VirusTotal hash verdict', tags: ['hash'], body: 'SHA256 {{hash}} was checked.' },
    { id: 'phish', title: 'Phishing URL blocked', tags: ['url', 'proxy'], body: 'The URL {{url}} was blocked.' },
    { id: 'close', title: 'Closed as false positive', tags: ['closure'], body: 'No further action. Checked against VirusTotal.' },
    { id: 'uber', title: 'Übergabe an Schicht', tags: [], body: 'Handover.' }
].map(template => templateSchema.parse(template));

const search = createTemplateSearch(templates);

/**
 * The IDs a query finds, best match first.
 */
function ids(query: string): string[] {
    return search.search(query).map(template => template.id);
}

describe('createTemplateSearch', () => {
    it('returns all templates in their order for an empty query', () => {
        expect(ids('')).toEqual(['vt', 'phish', 'close', 'uber']);
        expect(ids('   ')).toEqual(['vt', 'phish', 'close', 'uber']);
    });

    it('ranks a title match above a body match', () => {
        expect(ids('virustotal')).toEqual(['vt', 'close']);
    });

    it('tolerates typos', () => {
        expect(ids('virustotl')[0]).toBe('vt');
        expect(ids('phising')[0]).toBe('phish');
    });

    it('finds templates by tag and by text deep in the body', () => {
        expect(ids('proxy')).toEqual(['phish']);
        expect(ids('further action')).toContain('close');
    });

    it('ignores accents', () => {
        expect(ids('ubergabe')[0]).toBe('uber');
    });

    it('returns nothing for unrelated text', () => {
        expect(ids('kubernetes')).toEqual([]);
    });
});
