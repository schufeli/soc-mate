import { describe, expect, it } from 'vitest';
import { applyImport, mergeUsage, planImport } from '@/core/import';
import { templateSchema } from '@/core/template';
import type { ExistingLibrary } from '@/core/import';

const t = (id: string, body = 'Text', category?: string) => templateSchema.parse({ id, title: id, body, ...(category ? { category } : {}) });

const existing: ExistingLibrary = {
    templates: [t('mine', 'Old'), t('same'), t('starter-one')],
    categories: [{ id: 'malware', label: 'Malware' }],
    personalIds: new Set(['mine', 'same'])
};

describe('planImport', () => {
    it('sorts templates into new, identical and conflicts with personal or source templates', () => {
        const plan = planImport({ categories: [], templates: [t('fresh'), t('same'), t('mine', 'New'), t('starter-one', 'Changed')] }, existing);
        expect(plan.items.map(item => [item.template.id, item.status, item.conflictWith])).toEqual([
            ['fresh', 'new', undefined],
            ['same', 'identical', undefined],
            ['mine', 'conflict', 'personal'],
            ['starter-one', 'conflict', 'source']
        ]);
    });

    it('matches categories by ID, then by label, and adds the rest', () => {
        const plan = planImport({
            categories: [{ id: 'malware', label: 'Other label' }, { id: 'mal', label: 'MALWARE' }, { id: 'net', label: 'Network' }],
            templates: [t('a', 'x', 'malware'), t('b', 'x', 'mal'), t('c', 'x', 'net')]
        }, existing);
        expect(plan.items.map(item => item.template.category)).toEqual(['malware', 'malware', 'net']);
        expect(plan.categories).toEqual([{ id: 'net', label: 'Network' }]);
    });
});

describe('applyImport', () => {
    const plan = planImport({ categories: [], templates: [t('fresh'), t('same'), t('mine', 'New'), t('starter-one', 'Changed')] }, existing);
    const ids = new Set(existing.templates.map(template => template.id));

    it('keeps mine by default and always adds new templates', () => {
        expect(applyImport(plan, {}, ids).templates.map(template => template.id)).toEqual(['fresh']);
    });

    it('replaces personal templates, and source templates with a copy under the same ID', () => {
        const result = applyImport(plan, { 'mine': 'replace', 'starter-one': 'replace' }, ids);
        expect(result.templates.map(template => template.id)).toEqual(['fresh', 'mine', 'starter-one']);
    });

    it('imports under a new ID with Keep both', () => {
        const result = applyImport(plan, { 'mine': 'keep-both', 'starter-one': 'keep-both' }, ids);
        expect(result.templates.map(template => template.id)).toEqual(['fresh', 'mine-2', 'starter-one-2']);
        expect(result.idMap).toEqual({ 'mine': 'mine-2', 'starter-one': 'starter-one-2' });
    });
});

describe('mergeUsage', () => {
    it('merges favourites, last use and counts, follows new IDs and returns only changes', () => {
        const current = [
            { templateId: 'a', favourite: false, useCount: 5, lastUsed: '2026-12-01T00:00:00.000Z' },
            { templateId: 'b', favourite: true, useCount: 1 }
        ];
        const incoming = [
            { templateId: 'a', favourite: true, useCount: 2, lastUsed: '2026-12-10T00:00:00.000Z' },
            { templateId: 'b', favourite: false, useCount: 0 },
            { templateId: 'c', favourite: true, useCount: 1 }
        ];
        expect(mergeUsage(current, incoming, { c: 'c-2' })).toEqual([
            { templateId: 'a', favourite: true, useCount: 5, lastUsed: '2026-12-10T00:00:00.000Z' },
            { templateId: 'c-2', favourite: true, useCount: 1 }
        ]);
    });
});
