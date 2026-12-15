import { describe, expect, it } from 'vitest';
import { BACKUP_KIND, DEFAULT_BACKUP_STATE, buildBackup, buildTemplateFile, isBackupDue, parseBackupState, readImportFile } from '@/core/backup';
import { DEFAULT_SETTINGS } from '@/core/settings';
import { templateSchema } from '@/core/template';

const now = new Date('2026-12-15T14:32:00Z');
const template = templateSchema.parse({ id: 'mine', title: 'Mine', category: 'malware', body: 'Hash {{hash}}', placeholders: [{ key: 'hash' }] });
const all = [{ id: 'malware', label: 'Malware' }, { id: 'phishing', label: 'Phishing' }, { id: 'own', label: 'Own' }];

describe('buildTemplateFile', () => {
    it('includes personal categories and the categories the templates use', () => {
        const file = buildTemplateFile([template], [{ id: 'own', label: 'Own' }], all, now);
        expect(file).toMatchObject({ schemaVersion: 1, updated: '2026-12-15', templates: [template] });
        expect(file.categories.map(category => category.id)).toEqual(['malware', 'own']);
    });
});

describe('readImportFile', () => {
    it('reads an exported template file back', () => {
        const file = buildTemplateFile([template], [], all, now);
        const result = readImportFile(JSON.stringify(file));
        expect(result).toMatchObject({ ok: true, kind: 'templates', issues: [] });
        expect(result.ok && result.file.templates).toEqual([template]);
    });

    it('reads a full backup back, with settings and usage', () => {
        const usage = [{ templateId: 'mine', favourite: true, useCount: 3, lastUsed: '2026-12-14T10:00:00.000Z' }];
        const backup = buildBackup(buildTemplateFile([template], [], all, now), { ...DEFAULT_SETTINGS, defang: false }, usage, now);
        const result = readImportFile(JSON.stringify(backup));
        expect(result).toMatchObject({ ok: true, kind: 'backup', exportedAt: '2026-12-15T14:32:00.000Z', usage });
        expect(result.ok && result.kind === 'backup' && result.settings.defang).toBe(false);
    });

    it('prefixes issues inside a backup and rejects a broken one', () => {
        const backup = { kind: BACKUP_KIND, schemaVersion: 1, exportedAt: now.toISOString(), templates: { schemaVersion: 2 } };
        const result = readImportFile(JSON.stringify(backup));
        expect(result.ok).toBe(false);
        expect(result.issues[0].path).toBe('templates.schemaVersion');
        expect(readImportFile(JSON.stringify({ ...backup, exportedAt: 'yesterday' })).ok).toBe(false);
    });

    it('rejects broken JSON and unknown kinds', () => {
        expect(readImportFile('{').issues[0].message).toMatch(/^Not valid JSON/);
        expect(readImportFile('{"kind":"other"}').issues[0].message).toBe('Unknown file kind "other"');
    });
});

describe('parseBackupState', () => {
    it('falls back to the defaults for missing or broken values', () => {
        expect(parseBackupState(undefined)).toEqual({ lastExportedAt: null, hasUnexportedChanges: false });
        expect(parseBackupState({ lastExportedAt: 'yesterday', hasUnexportedChanges: 'yes' })).toEqual(DEFAULT_BACKUP_STATE);
    });

    it('keeps valid values', () => {
        const state = { lastExportedAt: '2026-12-01T08:00:00.000Z', hasUnexportedChanges: true };
        expect(parseBackupState(state)).toEqual(state);
    });
});

describe('isBackupDue', () => {
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

    it('is never due without unexported changes', () => {
        expect(isBackupDue({ lastExportedAt: null, hasUnexportedChanges: false }, now)).toBe(false);
    });

    it('is due when changes were never exported', () => {
        expect(isBackupDue({ lastExportedAt: null, hasUnexportedChanges: true }, now)).toBe(true);
    });

    it('waits seven days after the last export', () => {
        expect(isBackupDue({ lastExportedAt: daysAgo(6), hasUnexportedChanges: true }, now)).toBe(false);
        expect(isBackupDue({ lastExportedAt: daysAgo(8), hasUnexportedChanges: true }, now)).toBe(true);
    });
});
