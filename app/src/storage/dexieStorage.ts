import Dexie from 'dexie';
import type { EntityTable } from 'dexie';
import type { AppStorage } from '@/core/storage';
import type { BackupState } from '@/core/backup';
import type { Settings } from '@/core/settings';
import type { StoredSourceCache } from '@/core/source';
import type { Category, StoredTemplate } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

/**
 * The single settings row; the key is fixed because there is only one.
 */
interface SettingsRow {
    key: 'settings';
    value: Settings;
}

/**
 * The backup state (last export, unexported changes), kept as a second row of the settings table.
 */
interface BackupRow {
    key: 'backup';
    value: BackupState;
}

/**
 * The last good copy of the template URL's file, kept as a third row of the settings table.
 */
interface SourceCacheRow {
    key: 'template-source';
    value: StoredSourceCache;
}

/**
 * The browser database: settings (with the backup state and the template URL cache as further rows),
 * usage, personal templates and personal categories. Version 2 added the templates, version 3 the categories.
 */
const db = new Dexie('soc-mate') as Dexie & {
    settings: EntityTable<SettingsRow | BackupRow | SourceCacheRow, 'key'>;
    usage: EntityTable<TemplateUsage, 'templateId'>;
    templates: EntityTable<StoredTemplate, 'id'>;
    categories: EntityTable<Category, 'id'>;
};

db.version(1).stores({
    settings: '&key',
    usage: '&templateId'
});

db.version(2).stores({
    templates: '&id'
});

db.version(3).stores({
    categories: '&id'
});

/**
 * The web app's storage: IndexedDB through Dexie. Values come back unchecked;
 * the stores read them with the core parsers.
 */
export const dexieStorage: AppStorage = {
    loadSettings: async () => (await db.settings.get('settings'))?.value,
    saveSettings: async settings => { await db.settings.put({ key: 'settings', value: settings }); },
    loadUsage: () => db.usage.toArray(),
    saveUsage: async usage => { await db.usage.put(usage); },
    deleteUsage: templateId => db.usage.delete(templateId),
    loadTemplates: () => db.templates.toArray(),
    saveTemplate: async template => { await db.templates.put(template); },
    deleteTemplate: id => db.templates.delete(id),
    loadCategories: () => db.categories.toArray(),
    saveCategory: async category => { await db.categories.put(category); },
    deleteCategory: id => db.categories.delete(id),
    loadBackupState: async () => (await db.settings.get('backup'))?.value,
    saveBackupState: async state => { await db.settings.put({ key: 'backup', value: state }); },
    loadSourceCache: async () => (await db.settings.get('template-source'))?.value,
    saveSourceCache: async cache => { await db.settings.put({ key: 'template-source', value: cache }); }
};
