import { z } from 'zod';
import { parseTemplateFile } from '@/core/parser';
import { parseSettings } from '@/core/settings';
import { parseUsage } from '@/core/usage';
import type { ParseIssue } from '@/core/parser';
import type { Settings } from '@/core/settings';
import type { Category, Template, TemplateFile } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

/**
 * Marks a full backup, so import can tell it from a template file.
 */
export const BACKUP_KIND = 'soc-mate-backup';

/**
 * The published JSON Schema, referenced from exported template files for editors.
 */
export const TEMPLATE_FILE_SCHEMA_URL = 'https://mate.schufeli.app/template-file.schema.json';

/**
 * A full backup: the personal templates and categories as a template file, plus settings and usage.
 */
export interface Backup {
    kind: typeof BACKUP_KIND;
    schemaVersion: 1;
    exportedAt: string;
    templates: TemplateFile;
    settings: Settings;
    usage: TemplateUsage[];
}

/**
 * The backup wrapper; its parts are read with their own parsers.
 */
const backupHeaderSchema = z.object({
    kind: z.literal(BACKUP_KIND),
    schemaVersion: z.literal(1),
    exportedAt: z.iso.datetime(),
    templates: z.unknown(),
    settings: z.unknown().optional(),
    usage: z.array(z.unknown()).default([])
});

/**
 * What an imported file contains, or why it was rejected.
 */
export type ImportFile =
    | { ok: true; kind: 'templates'; file: TemplateFile; issues: ParseIssue[] }
    | { ok: true; kind: 'backup'; file: TemplateFile; issues: ParseIssue[]; settings: Settings; usage: TemplateUsage[]; exportedAt: string }
    | { ok: false; issues: ParseIssue[] };

/**
 * A template file with the personal templates, the personal categories and every category the
 * templates use (starter ones too), so the file is complete on its own. `updated` is the UTC date.
 */
export function buildTemplateFile(templates: Template[], personalCategories: Category[], allCategories: Category[], now: Date): TemplateFile {
    const used = new Set(templates.flatMap(template => template.category ? [template.category] : []));
    const personalIds = new Set(personalCategories.map(category => category.id));
    return {
        $schema: TEMPLATE_FILE_SCHEMA_URL,
        schemaVersion: 1,
        name: 'SOC-MATE personal templates',
        updated: now.toISOString().slice(0, 10),
        categories: allCategories.filter(category => personalIds.has(category.id) || used.has(category.id)),
        templates
    };
}

/**
 * A full backup taken at the given moment.
 */
export function buildBackup(file: TemplateFile, settings: Settings, usage: TemplateUsage[], now: Date): Backup {
    return { kind: BACKUP_KIND, schemaVersion: 1, exportedAt: now.toISOString(), templates: file, settings, usage };
}

/**
 * Reads an imported file: a full backup (recognised by `kind`) or a template file.
 * Issues inside a backup's templates get the prefix `templates.`.
 */
export function readImportFile(text: string): ImportFile {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch (error) {
        return { ok: false, issues: [{ severity: 'error', path: '(file)', message: `Not valid JSON: ${(error as Error).message}` }] };
    }

    if (typeof data !== 'object' || data === null || !('kind' in data)) {
        const result = parseTemplateFile(data);
        return result.ok ? { ok: true, kind: 'templates', file: result.file, issues: result.issues } : result;
    }

    if (data.kind !== BACKUP_KIND) {
        return { ok: false, issues: [{ severity: 'error', path: 'kind', message: `Unknown file kind ${JSON.stringify(data.kind)}` }] };
    }

    const header = backupHeaderSchema.safeParse(data);
    if (!header.success) {
        return { ok: false, issues: header.error.issues.map(issue => ({ severity: 'error', path: issue.path.join('.') || '(file)', message: issue.message })) };
    }

    const templates = parseTemplateFile(header.data.templates);
    const issues = templates.issues.map(issue => ({ ...issue, path: `templates.${issue.path}` }));
    if (!templates.ok) return { ok: false, issues };
    return {
        ok: true,
        kind: 'backup',
        file: templates.file,
        issues,
        settings: parseSettings(header.data.settings),
        usage: parseUsage(header.data.usage),
        exportedAt: header.data.exportedAt
    };
}

/**
 * How many days after the last export the reminder shows again, when there are unexported changes.
 */
export const BACKUP_REMINDER_DAYS = 7;

/**
 * When the analyst last exported, and whether personal templates or categories changed since.
 * Kept in the browser storage, never in a backup file. Each field falls back to its default on its own.
 */
export const backupStateSchema = z.object({
    lastExportedAt: z.iso.datetime().nullable().catch(null),
    hasUnexportedChanges: z.boolean().catch(false)
});

export type BackupState = z.infer<typeof backupStateSchema>;

/**
 * The state before the first export: never exported, nothing changed.
 */
export const DEFAULT_BACKUP_STATE: BackupState = backupStateSchema.parse({});

/**
 * Reads the stored backup state, falling back to the defaults for anything missing or invalid.
 */
export function parseBackupState(value: unknown): BackupState {
    return backupStateSchema.parse(typeof value === 'object' && value !== null ? value : {});
}

/**
 * Whether the analyst should be reminded to export: there are unexported changes and the last
 * export was never, or more than `BACKUP_REMINDER_DAYS` days before `now`.
 */
export function isBackupDue(state: BackupState, now: Date): boolean {
    if (!state.hasUnexportedChanges) return false;
    if (state.lastExportedAt === null) return true;
    return now.getTime() - Date.parse(state.lastExportedAt) > BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;
}
